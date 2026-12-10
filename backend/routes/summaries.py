import json

from fastapi import APIRouter, Body, Depends

from backend.dependencies import ServiceContainer, get_container
from backend.models.schemas import SummaryRequest, SummaryResponse
from backend.utils.exceptions import DocumentNotFoundError

router = APIRouter(prefix="/summaries", tags=["Summaries"])


@router.post("/{document_id}", response_model=SummaryResponse)
def generate_document_summary(
    document_id: str,
    payload: SummaryRequest = Body(default_factory=SummaryRequest),
    services: ServiceContainer = Depends(get_container),
) -> SummaryResponse:
    return services.summary.generate_summary(
        document_id=document_id,
        regenerate=payload.regenerate,
    )


@router.get("/{document_id}", response_model=SummaryResponse)
def get_document_summary(
    document_id: str,
    services: ServiceContainer = Depends(get_container),
) -> SummaryResponse:
    doc = services.db.get_document(document_id)
    if not doc:
        raise DocumentNotFoundError(f"Document '{document_id}' not found.")
    if not doc.get("summary_json"):
        raise DocumentNotFoundError(
            f"Summary has not been generated yet for '{doc['filename']}'."
        )

    cached = json.loads(doc["summary_json"])
    return SummaryResponse(
        document_id=doc["id"],
        document_name=doc["filename"],
        overview=cached.get("overview", ""),
        key_points=cached.get("key_points", []),
        topics=cached.get("topics", []),
        model_used=doc.get("summary_model") or services.llm.active_model_name,
        generated_at=doc.get("summary_generated_at") or doc["updated_at"],
        cached=True,
    )
