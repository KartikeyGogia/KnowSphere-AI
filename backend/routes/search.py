from fastapi import APIRouter, Depends

from backend.dependencies import ServiceContainer, get_container
from backend.models.schemas import SearchRequest, SearchResponse, SearchResultItem
from backend.utils.exceptions import DocumentNotFoundError

router = APIRouter(prefix="/search", tags=["Semantic Search"])


@router.post("", response_model=SearchResponse)
def semantic_search(
    payload: SearchRequest,
    services: ServiceContainer = Depends(get_container),
) -> SearchResponse:
    cleaned_query = payload.query.strip()
    if payload.document_id:
        doc = services.db.get_document(payload.document_id)
        if not doc:
            raise DocumentNotFoundError(f"Document '{payload.document_id}' not found.")

    query_embedding = services.embeddings.embed_query(cleaned_query)
    hits = services.vector_store.similarity_search(
        query_embedding=query_embedding,
        top_k=payload.top_k,
        document_id=payload.document_id,
    )

    results = [
        SearchResultItem(
            document_id=hit["document_id"],
            document_name=hit["document_name"],
            file_type=hit["file_type"],
            page_number=hit["page_number"],
            chunk_index=hit["chunk_index"],
            score=hit["score"],
            content=hit["content"],
        )
        for hit in hits
    ]

    return SearchResponse(
        query=cleaned_query,
        results=results,
        total=len(results),
    )
