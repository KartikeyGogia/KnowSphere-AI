from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field


class DocumentStatus(str, Enum):
    PROCESSING = "processing"
    READY = "ready"
    FAILED = "failed"


class DocumentResponse(BaseModel):
    id: str
    filename: str
    file_type: str
    file_size: int
    status: DocumentStatus
    page_count: int = 0
    chunk_count: int = 0
    error_message: Optional[str] = None
    has_summary: bool = False
    created_at: str
    updated_at: str


class DocumentListResponse(BaseModel):
    documents: List[DocumentResponse]
    total: int


class DocumentDeleteResponse(BaseModel):
    id: str
    filename: str
    deleted_chunks: int
    message: str


class SourceReference(BaseModel):
    document_id: str
    document_name: str
    page_number: Optional[int] = None
    chunk_index: int
    score: float
    excerpt: str


class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    document_id: Optional[str] = None
    top_k: Optional[int] = Field(default=None, ge=1, le=20)


class ChatMessageResponse(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    sources: List[SourceReference] = Field(default_factory=list)
    created_at: str


class ChatResponse(BaseModel):
    conversation_id: str
    conversation_title: str
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse
    has_sufficient_context: bool


class ConversationSummary(BaseModel):
    id: str
    title: str
    document_id: Optional[str] = None
    message_count: int = 0
    created_at: str
    updated_at: str


class ConversationListResponse(BaseModel):
    conversations: List[ConversationSummary]
    total: int


class ConversationDetailResponse(BaseModel):
    conversation: ConversationSummary
    messages: List[ChatMessageResponse]


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=1000)
    top_k: int = Field(default=8, ge=1, le=30)
    document_id: Optional[str] = None


class SearchResultItem(BaseModel):
    document_id: str
    document_name: str
    file_type: str
    page_number: Optional[int] = None
    chunk_index: int
    score: float
    content: str


class SearchResponse(BaseModel):
    query: str
    results: List[SearchResultItem]
    total: int


class SummaryRequest(BaseModel):
    regenerate: bool = False


class SummaryResponse(BaseModel):
    document_id: str
    document_name: str
    overview: str
    key_points: List[str]
    topics: List[str]
    model_used: str
    generated_at: str
    cached: bool = False


class ActivityItem(BaseModel):
    id: str
    event_type: str
    description: str
    document_id: Optional[str] = None
    created_at: str


class DashboardStatsResponse(BaseModel):
    total_documents: int
    ready_documents: int
    processing_documents: int
    failed_documents: int
    total_chunks: int
    total_conversations: int
    recent_documents: List[DocumentResponse]
    recent_activity: List[ActivityItem]


class HealthResponse(BaseModel):
    status: str
    app_name: str
    llm_provider: str
    llm_configured: bool
    embedding_model: str
    vector_store_chunks: int
