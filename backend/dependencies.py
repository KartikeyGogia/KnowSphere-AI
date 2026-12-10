from dataclasses import dataclass
from fastapi import Request

from backend.config import Settings, get_settings
from backend.services.database import DatabaseService
from backend.services.document_processor import DocumentProcessorService
from backend.services.embedding_service import EmbeddingService
from backend.services.llm_service import LLMService
from backend.services.rag_service import RAGService
from backend.services.summary_service import SummaryService
from backend.services.vector_store import VectorStoreService


@dataclass
class ServiceContainer:
    settings: Settings
    db: DatabaseService
    processor: DocumentProcessorService
    embeddings: EmbeddingService
    vector_store: VectorStoreService
    llm: LLMService
    rag: RAGService
    summary: SummaryService


def build_services(settings: Settings | None = None) -> ServiceContainer:
    cfg = settings or get_settings()
    cfg.ensure_directories()

    db = DatabaseService(cfg.database_file_path)
    processor = DocumentProcessorService(
        chunk_size=cfg.CHUNK_SIZE,
        chunk_overlap=cfg.CHUNK_OVERLAP,
    )
    embeddings = EmbeddingService(
        model_name=cfg.EMBEDDING_MODEL_NAME,
        backend=cfg.EMBEDDING_BACKEND,
        gemini_api_key=cfg.GEMINI_API_KEY,
        gemini_embedding_model=cfg.GEMINI_EMBEDDING_MODEL,
    )
    vector_store = VectorStoreService(
        persist_dir=cfg.chroma_path,
        collection_name=cfg.CHROMA_COLLECTION_NAME,
    )
    llm = LLMService(cfg)
    rag = RAGService(
        settings=cfg,
        db=db,
        embeddings=embeddings,
        vector_store=vector_store,
        llm=llm,
    )
    summary = SummaryService(
        db=db,
        vector_store=vector_store,
        llm=llm,
    )
    return ServiceContainer(
        settings=cfg,
        db=db,
        processor=processor,
        embeddings=embeddings,
        vector_store=vector_store,
        llm=llm,
        rag=rag,
        summary=summary,
    )


def get_container(request: Request) -> ServiceContainer:
    return request.app.state.services
