import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, UploadFile, status

from backend.dependencies import ServiceContainer, get_container
from backend.models.schemas import (
    DocumentDeleteResponse,
    DocumentListResponse,
    DocumentResponse,
    DocumentStatus,
)
from backend.routes.dashboard import to_document_response
from backend.utils.exceptions import (
    DocumentNotFoundError,
    DocumentProcessingError,
    DuplicateDocumentError,
    KnowSphereError,
)
from backend.utils.file_utils import (
    compute_sha256,
    sanitize_filename,
    validate_upload_file,
)

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    services: ServiceContainer = Depends(get_container),
) -> DocumentResponse:
    safe_name = sanitize_filename(file.filename or "")
    raw_bytes = await file.read()
    ext = validate_upload_file(
        filename=safe_name,
        size_bytes=len(raw_bytes),
        max_size_mb=services.settings.MAX_FILE_SIZE_MB,
    )

    file_hash = compute_sha256(raw_bytes)
    existing = services.db.get_document_by_hash(file_hash)
    if existing:
        raise DuplicateDocumentError(
            f"Duplicate document detected: '{existing['filename']}' has already been uploaded and indexed."
        )

    doc_id = str(uuid.uuid4())
    stored_filename = f"{doc_id}_{safe_name}"
    storage_path = services.settings.upload_path / stored_filename
    storage_path.write_bytes(raw_bytes)

    services.db.create_document(
        doc_id=doc_id,
        filename=safe_name,
        file_type=ext.lstrip(".").upper(),
        file_size=len(raw_bytes),
        file_hash=file_hash,
        storage_path=str(storage_path),
        status=DocumentStatus.PROCESSING.value,
    )

    try:
        # Pipeline: Extraction -> Cleaning -> Chunking -> Embedding -> ChromaDB Storage
        page_count, chunks = services.processor.process_file(storage_path, ext)
        chunk_texts = [chunk.text for chunk in chunks]
        chunk_embeddings = services.embeddings.embed_texts(chunk_texts)
        stored_count = services.vector_store.add_chunks(
            document_id=doc_id,
            document_name=safe_name,
            file_type=ext.lstrip(".").upper(),
            chunks=chunks,
            embeddings=chunk_embeddings,
        )

        updated = services.db.update_document_status(
            doc_id=doc_id,
            status=DocumentStatus.READY.value,
            page_count=page_count,
            chunk_count=stored_count,
        )
        services.db.log_activity(
            event_type="document_uploaded",
            description=f"Indexed '{safe_name}' ({stored_count} chunks, {page_count} page(s))",
            document_id=doc_id,
        )
        return to_document_response(updated)

    except KnowSphereError as exc:
        services.db.update_document_status(
            doc_id=doc_id,
            status=DocumentStatus.FAILED.value,
            error_message=exc.detail,
        )
        services.db.log_activity(
            event_type="document_failed",
            description=f"Processing failed for '{safe_name}': {exc.detail}",
            document_id=doc_id,
        )
        raise
    except Exception as exc:
        services.db.update_document_status(
            doc_id=doc_id,
            status=DocumentStatus.FAILED.value,
            error_message=str(exc),
        )
        services.db.log_activity(
            event_type="document_failed",
            description=f"Processing failed for '{safe_name}': {exc}",
            document_id=doc_id,
        )
        raise DocumentProcessingError(f"Failed to process '{safe_name}': {exc}") from exc


@router.get("", response_model=DocumentListResponse)
def list_documents(
    services: ServiceContainer = Depends(get_container),
) -> DocumentListResponse:
    rows = services.db.list_documents()
    docs = [to_document_response(row) for row in rows]
    return DocumentListResponse(documents=docs, total=len(docs))


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: str,
    services: ServiceContainer = Depends(get_container),
) -> DocumentResponse:
    row = services.db.get_document(document_id)
    if not row:
        raise DocumentNotFoundError(f"Document '{document_id}' not found.")
    return to_document_response(row)


@router.delete("/{document_id}", response_model=DocumentDeleteResponse)
def delete_document(
    document_id: str,
    services: ServiceContainer = Depends(get_container),
) -> DocumentDeleteResponse:
    row = services.db.get_document(document_id)
    if not row:
        raise DocumentNotFoundError(f"Document '{document_id}' not found.")

    deleted_chunks = services.vector_store.delete_document_chunks(document_id)

    storage_path = Path(row["storage_path"])
    if storage_path.exists():
        storage_path.unlink(missing_ok=True)

    services.db.delete_document(document_id)
    services.db.log_activity(
        event_type="document_deleted",
        description=f"Deleted '{row['filename']}' ({deleted_chunks} indexed chunks removed)",
        document_id=None,
    )

    return DocumentDeleteResponse(
        id=document_id,
        filename=row["filename"],
        deleted_chunks=deleted_chunks,
        message=f"Document '{row['filename']}' deleted successfully.",
    )
