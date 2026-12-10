from pathlib import Path
from typing import Any, Dict, List, Optional

import chromadb

from backend.services.document_processor import DocumentChunk


class VectorStoreService:
    """Persistent ChromaDB vector store for document chunk embeddings and retrieval."""

    def __init__(self, persist_dir: Path, collection_name: str = "knowsphere_documents"):
        persist_dir.mkdir(parents=True, exist_ok=True)
        self.client = chromadb.PersistentClient(path=str(persist_dir))
        self.collection = self.client.get_or_create_collection(
            name=collection_name,
            metadata={"hnsw:space": "cosine"},
        )

    def add_chunks(
        self,
        document_id: str,
        document_name: str,
        file_type: str,
        chunks: List[DocumentChunk],
        embeddings: List[List[float]],
    ) -> int:
        if not chunks:
            return 0

        ids = [f"{document_id}::chunk_{chunk.chunk_index}" for chunk in chunks]
        documents = [chunk.text for chunk in chunks]
        metadatas = [
            {
                "document_id": document_id,
                "document_name": document_name,
                "file_type": file_type,
                "chunk_index": chunk.chunk_index,
                "page_number": chunk.page_number if chunk.page_number is not None else -1,
            }
            for chunk in chunks
        ]

        # Upsert in batches to avoid SQLite/Chroma payload limits on large documents
        batch_size = 250
        for start in range(0, len(ids), batch_size):
            end = start + batch_size
            self.collection.upsert(
                ids=ids[start:end],
                embeddings=embeddings[start:end],
                documents=documents[start:end],
                metadatas=metadatas[start:end],
            )
        return len(chunks)

    def similarity_search(
        self,
        query_embedding: List[float],
        top_k: int = 5,
        document_id: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        total = self.collection.count()
        if total == 0:
            return []

        where_filter = {"document_id": document_id} if document_id else None
        effective_k = min(top_k, total)

        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=effective_k,
            where=where_filter,
            include=["documents", "metadatas", "distances"],
        )

        docs = results.get("documents", [[]])[0]
        metas = results.get("metadatas", [[]])[0]
        distances = results.get("distances", [[]])[0]

        formatted: List[Dict[str, Any]] = []
        for text, meta, distance in zip(docs, metas, distances):
            # Chroma cosine distance = 1 - cosine_similarity
            similarity = max(0.0, min(1.0, 1.0 - float(distance)))
            raw_page = meta.get("page_number", -1)
            page_number = int(raw_page) if raw_page is not None and int(raw_page) > 0 else None

            formatted.append(
                {
                    "document_id": meta.get("document_id", ""),
                    "document_name": meta.get("document_name", "Unknown"),
                    "file_type": meta.get("file_type", ""),
                    "chunk_index": int(meta.get("chunk_index", 0)),
                    "page_number": page_number,
                    "score": round(similarity, 4),
                    "content": text,
                }
            )
        return formatted

    def get_document_chunks(self, document_id: str) -> List[Dict[str, Any]]:
        results = self.collection.get(
            where={"document_id": document_id},
            include=["documents", "metadatas"],
        )
        docs = results.get("documents") or []
        metas = results.get("metadatas") or []

        items: List[Dict[str, Any]] = []
        for text, meta in zip(docs, metas):
            raw_page = meta.get("page_number", -1)
            page_number = int(raw_page) if raw_page is not None and int(raw_page) > 0 else None
            items.append(
                {
                    "document_id": meta.get("document_id", document_id),
                    "document_name": meta.get("document_name", "Unknown"),
                    "chunk_index": int(meta.get("chunk_index", 0)),
                    "page_number": page_number,
                    "content": text,
                }
            )
        items.sort(key=lambda item: item["chunk_index"])
        return items

    def delete_document_chunks(self, document_id: str) -> int:
        existing = self.collection.get(where={"document_id": document_id}, include=[])
        ids = existing.get("ids") or []
        if not ids:
            return 0
        self.collection.delete(where={"document_id": document_id})
        return len(ids)

    def count_chunks(self) -> int:
        return self.collection.count()
