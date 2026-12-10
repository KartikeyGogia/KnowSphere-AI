import importlib.util
import threading
from typing import Any, List, Optional

from backend.utils.exceptions import LLMConfigurationError


class EmbeddingService:
    """
    Generates dense vector embeddings using Sentence Transformers (PyTorch),
    ChromaDB's ONNX all-MiniLM-L6-v2 runtime, or Google Gemini Embeddings API.
    """

    def __init__(
        self,
        model_name: str = "sentence-transformers/all-MiniLM-L6-v2",
        backend: str = "auto",
        gemini_api_key: str = "",
        gemini_embedding_model: str = "models/gemini-embedding-001",
    ):
        self.model_name = model_name
        self.gemini_api_key = gemini_api_key
        self.gemini_embedding_model = gemini_embedding_model
        self.backend = self._resolve_backend(backend)
        self._model: Optional[Any] = None
        self._lock = threading.Lock()

    @staticmethod
    def _resolve_backend(backend: str) -> str:
        normalized = (backend or "auto").strip().lower()
        if normalized in ("gemini", "onnx", "sentence_transformers"):
            return normalized
        if importlib.util.find_spec("sentence_transformers") is not None:
            return "sentence_transformers"
        return "onnx"

    def _get_model(self) -> Any:
        if self._model is None:
            with self._lock:
                if self._model is None:
                    if self.backend == "gemini":
                        api_key = (self.gemini_api_key or "").strip()
                        if not api_key:
                            raise LLMConfigurationError(
                                "GEMINI_API_KEY is required when EMBEDDING_BACKEND=gemini."
                            )
                        from langchain_google_genai import GoogleGenerativeAIEmbeddings

                        self._model = GoogleGenerativeAIEmbeddings(
                            model=self.gemini_embedding_model,
                            google_api_key=api_key,
                        )
                    elif self.backend == "onnx":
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

        if self.backend == "gemini":
            return model.embed_documents(texts, output_dimensionality=768)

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

        if self.backend == "gemini":
            return model.embed_query(query, output_dimensionality=768)

        if self.backend == "onnx":
            vec = model([query])[0]
            return vec.tolist() if hasattr(vec, "tolist") else list(vec)

        vector = model.encode(
            query,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return vector.tolist()
