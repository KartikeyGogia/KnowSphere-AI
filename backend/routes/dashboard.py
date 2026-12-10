from typing import Any, Dict

from fastapi import APIRouter, Depends

from backend.dependencies import ServiceContainer, get_container
from backend.models.schemas import (
    ActivityItem,
    DashboardStatsResponse,
    DocumentResponse,
    DocumentStatus,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def to_document_response(row: Dict[str, Any]) -> DocumentResponse:
    return DocumentResponse(
        id=row["id"],
        filename=row["filename"],
        file_type=row["file_type"],
        file_size=row["file_size"],
        status=DocumentStatus(row["status"]),
        page_count=row.get("page_count", 0),
        chunk_count=row.get("chunk_count", 0),
        error_message=row.get("error_message"),
        has_summary=bool(row.get("summary_json")),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


@router.get("", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    services: ServiceContainer = Depends(get_container),
) -> DashboardStatsResponse:
    counts = services.db.get_dashboard_counts()
    recent_docs = [to_document_response(row) for row in services.db.list_documents(limit=5)]
    recent_activity = [
        ActivityItem(
            id=row["id"],
            event_type=row["event_type"],
            description=row["description"],
            document_id=row.get("document_id"),
            created_at=row["created_at"],
        )
        for row in services.db.list_recent_activity(limit=10)
    ]

    return DashboardStatsResponse(
        total_documents=counts["total_documents"],
        ready_documents=counts["ready_documents"],
        processing_documents=counts["processing_documents"],
        failed_documents=counts["failed_documents"],
        total_chunks=counts["total_chunks"],
        total_conversations=counts["total_conversations"],
        recent_documents=recent_docs,
        recent_activity=recent_activity,
    )
