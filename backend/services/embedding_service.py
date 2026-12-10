import importlib.util
import threading
from typing import Any, List, Optional


class EmbeddingService:
    """
    Generates 384-dim dense embeddings using Sentence Transformers (PyTorch)
    or ChromaDB's lightweight ONNX all-MiniLM-L6-v2 runtime for low-memory hosts.
    """

    def __init__(
        self,
        model_name: str = "sentence-transformers/all-MiniLM-L6-v2",
        backend: str = "auto",
    ):
        self.model_name = model_name
        self.backend = self._resolve_backend(backend)
        self._model: Optional[Any] = None
        self._lock = threading.Lock()

    @staticmethod
    def _resolve_backend(backend: str) -> str:
        normalized = (backend or "auto").strip().lower()
        if normalized in ("onnx", "sentence_transformers"):
            return normalized
        if importlib.util.find_spec("sentence_transformers") is not None:
            return "sentence_transformers"
        return "onnx"

    def _get_model(self) -> Any:
        if self._model is None:
            with self._lock:
                if self._model is None:
                    if self.backend == "onnx":
                        from chromadb.utils.embedding_functions import ONNXMiniLM_L6_V2

                        self._model = ONNXMiniLM_L6_V2()
                    else:
                        from sentence_transformers import SentenceTransformer

                        try:
                            # Prefer already-cached weights for fast, offline-capable startup
                            self._model = SentenceTransformer(self.model_name, local_files_only=True)
                        except Exception:
                            self._model = SentenceTransformer(self.model_name)
        return self._model

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        model = self._get_model()

        if self.backend == "onnx":
            embeddings: List[List[float]] = []
            for start in range(0, len(texts), 32):
                batch = texts[start : start + 32]
                vectors = model(batch)
                embeddings.extend(
                    vec.tolist() if hasattr(vec, "tolist") else list(vec) for vec in vectors
                )
            return embeddings

        vectors = model.encode(
            texts,
            batch_size=32,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return vectors.tolist()

    def embed_query(self, query: str) -> List[float]:
        model = self._get_model()

        if self.backend == "onnx":
            vec = model([query])[0]
            return vec.tolist() if hasattr(vec, "tolist") else list(vec)

        vector = model.encode(
            query,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return vector.tolist()
