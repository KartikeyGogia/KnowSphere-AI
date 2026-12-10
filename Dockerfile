# Lightweight backend container for Render Free (uses ONNX all-MiniLM-L6-v2, ~215 MB RAM)
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOME=/app \
    PORT=8000 \
    APP_ENV=production \
    EMBEDDING_BACKEND=onnx \
    OMP_NUM_THREADS=1 \
    MKL_NUM_THREADS=1

WORKDIR /app

COPY backend/requirements-render.txt ./backend/requirements-render.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r backend/requirements-render.txt

# Pre-cache ChromaDB's ONNX all-MiniLM-L6-v2 weights at build time
RUN python -c "from chromadb.utils.embedding_functions import ONNXMiniLM_L6_V2; ef = ONNXMiniLM_L6_V2(); ef(['warmup'])"

COPY backend/ ./backend/

RUN mkdir -p /app/backend/data/uploads /app/backend/data/chroma_db /app/.cache && \
    chmod -R 777 /app/backend/data /app/.cache

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
