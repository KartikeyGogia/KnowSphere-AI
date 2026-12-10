import json
from typing import Dict

from fastapi import APIRouter, Depends

from backend.dependencies import ServiceContainer, get_container
from backend.models.schemas import (
    ChatMessageResponse,
    ChatRequest,
    ChatResponse,
    ConversationDetailResponse,
    ConversationListResponse,
    ConversationSummary,
    SourceReference,
)
from backend.utils.exceptions import ConversationNotFoundError

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.post("", response_model=ChatResponse)
def ask_question(
    payload: ChatRequest,
    services: ServiceContainer = Depends(get_container),
) -> ChatResponse:
    return services.rag.answer_question(
        query=payload.query,
        conversation_id=payload.conversation_id,
        document_id=payload.document_id,
        top_k=payload.top_k,
    )


@router.get("/conversations", response_model=ConversationListResponse)
def list_conversations(
    services: ServiceContainer = Depends(get_container),
) -> ConversationListResponse:
    rows = services.db.list_conversations()
    items = [
        ConversationSummary(
            id=row["id"],
            title=row["title"],
            document_id=row.get("document_id"),
            message_count=row.get("message_count", 0),
            created_at=row["created_at"],
            updated_at=row["updated_at"],
        )
        for row in rows
    ]
    return ConversationListResponse(conversations=items, total=len(items))


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailResponse)
def get_conversation_detail(
    conversation_id: str,
    services: ServiceContainer = Depends(get_container),
) -> ConversationDetailResponse:
    conv = services.db.get_conversation(conversation_id)
    if not conv:
        raise ConversationNotFoundError(f"Conversation '{conversation_id}' not found.")

    msg_rows = services.db.get_messages(conversation_id)
    messages = [
        ChatMessageResponse(
            id=m["id"],
            conversation_id=m["conversation_id"],
            role=m["role"],
            content=m["content"],
            sources=[SourceReference(**s) for s in json.loads(m.get("sources_json") or "[]")],
            created_at=m["created_at"],
        )
        for m in msg_rows
    ]

    return ConversationDetailResponse(
        conversation=ConversationSummary(
            id=conv["id"],
            title=conv["title"],
            document_id=conv.get("document_id"),
            message_count=conv.get("message_count", len(messages)),
            created_at=conv["created_at"],
            updated_at=conv["updated_at"],
        ),
        messages=messages,
    )


@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    services: ServiceContainer = Depends(get_container),
) -> Dict[str, str]:
    deleted = services.db.delete_conversation(conversation_id)
    if not deleted:
        raise ConversationNotFoundError(f"Conversation '{conversation_id}' not found.")
    return {"id": conversation_id, "message": "Conversation deleted successfully."}
