import json
from typing import Any, Dict, List, Optional

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder

from backend.config import Settings
from backend.models.schemas import (
    ChatMessageResponse,
    ChatResponse,
    SourceReference,
)
from backend.services.database import DatabaseService
from backend.services.embedding_service import EmbeddingService
from backend.services.llm_service import LLMService
from backend.services.vector_store import VectorStoreService
from backend.utils.exceptions import ConversationNotFoundError, DocumentNotFoundError

RAG_SYSTEM_PROMPT = """You are KnowSphere AI, an intelligent enterprise knowledge assistant.
Your sole responsibility is to answer the user's question accurately using ONLY the retrieved document context provided below.

Strict Grounding Rules:
1. Base every claim strictly on the provided Retrieved Context. Do NOT use outside knowledge, assumptions, or extrapolation.
2. If the Retrieved Context does not contain enough information to answer the question, clearly state:
   "I could not find sufficient information in the uploaded documents to answer this question."
   and briefly explain what related topics (if any) were present.
3. Cite source document names and page numbers inline where applicable (e.g., [filename.pdf, Page 3] or [notes.docx]).
4. Keep answers clear, well-structured, concise, and directly responsive to the user's query.
"""

RAG_HUMAN_PROMPT = """Retrieved Context:
{context}

User Question:
{question}"""


class RAGService:
    """Orchestrates query embedding, vector retrieval, context assembly, and grounded LLM generation."""

    def __init__(
        self,
        settings: Settings,
        db: DatabaseService,
        embeddings: EmbeddingService,
        vector_store: VectorStoreService,
        llm: LLMService,
    ):
        self.settings = settings
        self.db = db
        self.embeddings = embeddings
        self.vector_store = vector_store
        self.llm = llm
        self.prompt = ChatPromptTemplate.from_messages(
            [
                ("system", RAG_SYSTEM_PROMPT),
                MessagesPlaceholder(variable_name="chat_history"),
                ("human", RAG_HUMAN_PROMPT),
            ]
        )

    def answer_question(
        self,
        query: str,
        conversation_id: Optional[str] = None,
        document_id: Optional[str] = None,
        top_k: Optional[int] = None,
    ) -> ChatResponse:
        cleaned_query = query.strip()
        if document_id:
            doc = self.db.get_document(document_id)
            if not doc:
                raise DocumentNotFoundError(f"Target document '{document_id}' was not found.")

        # Resolve or create conversation
        if conversation_id:
            conversation = self.db.get_conversation(conversation_id)
            if not conversation:
                raise ConversationNotFoundError(f"Conversation '{conversation_id}' not found.")
            effective_doc_id = document_id if document_id is not None else conversation.get("document_id")
        else:
            title = self._generate_title(cleaned_query)
            conversation = self.db.create_conversation(title=title, document_id=document_id)
            effective_doc_id = document_id

        # Fetch recent conversation history BEFORE persisting the new user turn
        prior_messages = self.db.get_messages(conversation["id"], limit=8)
        chat_history = self._to_langchain_history(prior_messages)

        # Persist user message
        user_msg_row = self.db.add_message(
            conversation_id=conversation["id"],
            role="user",
            content=cleaned_query,
            sources=[],
        )

        # Step 1: Query Embedding
        query_embedding = self.embeddings.embed_query(cleaned_query)

        # Step 2: Similarity Search in ChromaDB
        k = top_k or self.settings.RETRIEVAL_TOP_K
        raw_hits = self.vector_store.similarity_search(
            query_embedding=query_embedding,
            top_k=k,
            document_id=effective_doc_id,
        )

        # Step 3: Filter relevant chunks by similarity threshold
        relevant_hits = [
            hit for hit in raw_hits if hit["score"] >= self.settings.RELEVANCE_SCORE_THRESHOLD
        ]

        if not relevant_hits:
            no_context_answer = (
                "I could not find relevant information in your uploaded documents to answer that question. "
                "Please upload a document covering this topic or rephrase your question."
            )
            assistant_row = self.db.add_message(
                conversation_id=conversation["id"],
                role="assistant",
                content=no_context_answer,
                sources=[],
            )
            self.db.log_activity(
                event_type="chat_query",
                description=f"Answered query (no matching context): '{cleaned_query[:60]}'",
                document_id=effective_doc_id,
            )
            return ChatResponse(
                conversation_id=conversation["id"],
                conversation_title=conversation["title"],
                user_message=self._row_to_message_schema(user_msg_row),
                assistant_message=self._row_to_message_schema(assistant_row),
                has_sufficient_context=False,
            )

        # Step 4: Context Construction
        context_text = self._build_context_block(relevant_hits)
        sources_payload = self._build_sources(relevant_hits)

        # Step 5: Structured Prompt + LLM Generation
        formatted_messages = self.prompt.format_messages(
            chat_history=chat_history,
            context=context_text,
            question=cleaned_query,
        )
        answer_text = self.llm.generate(formatted_messages)

        assistant_row = self.db.add_message(
            conversation_id=conversation["id"],
            role="assistant",
            content=answer_text,
            sources=sources_payload,
        )
        self.db.log_activity(
            event_type="chat_query",
            description=f"AI answered '{cleaned_query[:60]}' using {len(sources_payload)} source chunk(s)",
            document_id=effective_doc_id,
        )

        return ChatResponse(
            conversation_id=conversation["id"],
            conversation_title=conversation["title"],
            user_message=self._row_to_message_schema(user_msg_row),
            assistant_message=self._row_to_message_schema(assistant_row),
            has_sufficient_context=True,
        )

    @staticmethod
    def _generate_title(query: str) -> str:
        clean = " ".join(query.split())
        return clean if len(clean) <= 56 else clean[:53] + "..."

    @staticmethod
    def _to_langchain_history(rows: List[Dict[str, Any]]) -> List[BaseMessage]:
        history: List[BaseMessage] = []
        for row in rows:
            if row["role"] == "user":
                history.append(HumanMessage(content=row["content"]))
            elif row["role"] == "assistant":
                history.append(AIMessage(content=row["content"]))
        return history

    @staticmethod
    def _build_context_block(hits: List[Dict[str, Any]]) -> str:
        blocks = []
        for idx, hit in enumerate(hits, start=1):
            page_label = f"Page {hit['page_number']}" if hit["page_number"] else "N/A"
            header = (
                f"[Source {idx} | Document: {hit['document_name']} | "
                f"Page: {page_label} | Relevance: {hit['score']:.2f}]"
            )
            blocks.append(f"{header}\n{hit['content']}")
        return "\n\n---\n\n".join(blocks)

    @staticmethod
    def _build_sources(hits: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        sources: List[Dict[str, Any]] = []
        for hit in hits:
            excerpt = hit["content"][:280].strip()
            if len(hit["content"]) > 280:
                excerpt += "..."
            sources.append(
                {
                    "document_id": hit["document_id"],
                    "document_name": hit["document_name"],
                    "page_number": hit["page_number"],
                    "chunk_index": hit["chunk_index"],
                    "score": hit["score"],
                    "excerpt": excerpt,
                }
            )
        return sources

    @staticmethod
    def _row_to_message_schema(row: Dict[str, Any]) -> ChatMessageResponse:
        raw_sources = json.loads(row.get("sources_json") or "[]")
        return ChatMessageResponse(
            id=row["id"],
            conversation_id=row["conversation_id"],
            role=row["role"],
            content=row["content"],
            sources=[SourceReference(**src) for src in raw_sources],
            created_at=row["created_at"],
        )
