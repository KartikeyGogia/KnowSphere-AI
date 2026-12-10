# Lightweight backend container for Render Free (uses Gemini API embeddings, < 200 MB RAM)
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MALLOC_ARENA_MAX=2 \
    HOME=/app \
    PORT=8000 \
    APP_ENV=production \
    EMBEDDING_BACKEND=gemini \
    OMP_NUM_THREADS=1 \
    MKL_NUM_THREADS=1

WORKDIR /app

COPY backend/requirements-render.txt ./backend/requirements-render.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r backend/requirements-render.txt

COPY backend/ ./backend/

RUN mkdir -p /app/backend/data/uploads /app/backend/data/chroma_db && \
    chmod -R 777 /app/backend/data

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
