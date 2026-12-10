import json
import re
from typing import Any, Dict, List

from langchain_core.prompts import ChatPromptTemplate

from backend.models.schemas import DocumentStatus, SummaryResponse
from backend.services.database import DatabaseService
from backend.services.llm_service import LLMService
from backend.services.vector_store import VectorStoreService
from backend.utils.exceptions import DocumentNotFoundError, DocumentProcessingError

SUMMARY_SYSTEM_PROMPT = """You are KnowSphere AI, an expert technical analyst and knowledge synthesizer.
Analyze the provided document content and generate a concise, high-signal structured summary.

Return ONLY valid JSON with this exact schema:
{{
  "overview": "A clear 2-4 sentence executive summary of the document's purpose and main conclusions.",
  "key_points": [
    "Important point 1",
    "Important point 2"
  ],
  "topics": [
    "Topic 1",
    "Topic 2"
  ]
}}

Rules:
- Ground everything strictly in the provided text.
- Provide 4 to 8 crisp, informative key_points.
- Provide 3 to 6 short topic tags.
- Do not include markdown fences or extra commentary outside the JSON object.
"""

MAP_SYSTEM_PROMPT = """You are KnowSphere AI. Extract the core facts, arguments, and important details from this section of a larger document.
Be concise and bullet-pointed. Stick strictly to the text provided."""


class SummaryService:
    """Generates and caches structured document summaries using LangChain and the configured LLM."""

    MAX_DIRECT_CHARS = 18000

    def __init__(
        self,
        db: DatabaseService,
        vector_store: VectorStoreService,
        llm: LLMService,
    ):
        self.db = db
        self.vector_store = vector_store
        self.llm = llm
        self.final_prompt = ChatPromptTemplate.from_messages(
            [
                ("system", SUMMARY_SYSTEM_PROMPT),
                ("human", "Document Name: {document_name}\n\nContent:\n{content}"),
            ]
        )
        self.map_prompt = ChatPromptTemplate.from_messages(
            [
                ("system", MAP_SYSTEM_PROMPT),
                ("human", "Section {part_num} of {document_name}:\n\n{content}"),
            ]
        )

    def generate_summary(self, document_id: str, regenerate: bool = False) -> SummaryResponse:
        doc = self.db.get_document(document_id)
        if not doc:
            raise DocumentNotFoundError(f"Document '{document_id}' not found.")

        if doc["status"] != DocumentStatus.READY.value:
            raise DocumentProcessingError(
                f"Document '{doc['filename']}' is currently '{doc['status']}' and cannot be summarized."
            )

        # Return cached summary unless regeneration is requested
        if not regenerate and doc.get("summary_json"):
            cached = json.loads(doc["summary_json"])
            return SummaryResponse(
                document_id=doc["id"],
                document_name=doc["filename"],
                overview=cached.get("overview", ""),
                key_points=cached.get("key_points", []),
                topics=cached.get("topics", []),
                model_used=doc.get("summary_model") or self.llm.active_model_name,
                generated_at=doc.get("summary_generated_at") or doc["updated_at"],
                cached=True,
            )

        chunks = self.vector_store.get_document_chunks(document_id)
        if not chunks:
            raise DocumentProcessingError(
                f"No indexed text chunks were found for '{doc['filename']}'."
            )

        full_text = "\n\n".join(chunk["content"] for chunk in chunks)
        content_for_final = (
            full_text
            if len(full_text) <= self.MAX_DIRECT_CHARS
            else self._map_reduce_condense(doc["filename"], chunks)
        )

        messages = self.final_prompt.format_messages(
            document_name=doc["filename"],
            content=content_for_final,
        )
        raw_output = self.llm.generate(messages)
        parsed = self._parse_summary_json(raw_output)

        model_used = f"{self.llm.provider}/{self.llm.active_model_name}"
        generated_at = self.db.save_document_summary(
            doc_id=document_id,
            summary_data=parsed,
            model_used=model_used,
        )
        self.db.log_activity(
            event_type="summary_generated",
            description=f"Generated summary for '{doc['filename']}'",
            document_id=document_id,
        )

        return SummaryResponse(
            document_id=doc["id"],
            document_name=doc["filename"],
            overview=parsed["overview"],
            key_points=parsed["key_points"],
            topics=parsed["topics"],
            model_used=model_used,
            generated_at=generated_at,
            cached=False,
        )

    def _map_reduce_condense(self, document_name: str, chunks: List[Dict[str, Any]]) -> str:
        """Condense large documents into section notes before final synthesis."""
        batches: List[str] = []
        current_batch: List[str] = []
        current_len = 0

        for chunk in chunks:
            text = chunk["content"]
            if current_len + len(text) > 12000 and current_batch:
                batches.append("\n\n".join(current_batch))
                current_batch = [text]
                current_len = len(text)
            else:
                current_batch.append(text)
                current_len += len(text)
        if current_batch:
            batches.append("\n\n".join(current_batch))

        condensed_notes: List[str] = []
        for idx, batch_text in enumerate(batches[:8], start=1):
            messages = self.map_prompt.format_messages(
                part_num=idx,
                document_name=document_name,
                content=batch_text,
            )
            condensed_notes.append(self.llm.generate(messages))

        return "\n\n".join(condensed_notes)

    @staticmethod
    def _parse_summary_json(raw_output: str) -> Dict[str, Any]:
        cleaned = raw_output.strip()
        fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
        if fence_match:
            cleaned = fence_match.group(1).strip()

        try:
            data = json.loads(cleaned)
            overview = str(data.get("overview", "")).strip()
            key_points = [str(p).strip() for p in data.get("key_points", []) if str(p).strip()]
            topics = [str(t).strip() for t in data.get("topics", []) if str(t).strip()]
            if overview:
                return {
                    "overview": overview,
                    "key_points": key_points or ["Key points extracted from document."],
                    "topics": topics or ["General"],
                }
        except json.JSONDecodeError:
            pass

        # Fallback if the LLM returned plain prose instead of strict JSON
        lines = [line.strip("-* \t") for line in raw_output.splitlines() if line.strip()]
        overview = lines[0] if lines else raw_output.strip()
        key_points = lines[1:7] if len(lines) > 1 else [overview]
        return {
            "overview": overview,
            "key_points": key_points,
            "topics": ["Document Summary"],
        }
