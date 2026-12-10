# KnowSphere AI – Intelligent Knowledge Management Platform

KnowSphere AI is a full-stack Retrieval-Augmented Generation (RAG) document intelligence platform. Upload PDF, DOCX, and TXT documents, index their contents into persistent vector storage, run semantic searches, generate structured executive summaries, and hold citation-grounded conversations powered by LangChain, Hugging Face Sentence Transformers, ChromaDB, and Google Gemini or OpenAI.

---

## Architecture & Pipeline

### Document Ingestion Pipeline
`Document Upload → SHA-256 Deduplication → Text Extraction (PyPDF / python-docx) → Text Cleaning → Recursive Chunking → Sentence Transformer Embeddings → Persistent ChromaDB Storage`

### RAG Question-Answering Pipeline
`User Query → Query Embedding → Cosine Similarity Search (ChromaDB) → Relevance Thresholding → Structured Context + History Prompt → LLM Generation (Gemini / OpenAI) → Source Citations`

---

## Project Structure

```text
├── .env.example
├── README.md
├── backend/
│   ├── main.py                     # FastAPI entry point, CORS, exception handlers
│   ├── config.py                   # Environment-backed Pydantic settings
│   ├── dependencies.py             # Service container wiring
│   ├── requirements.txt            # Python dependencies
│   ├── models/
│   │   └── schemas.py              # Pydantic request/response schemas
│   ├── routes/
│   │   ├── health.py               # /api/health
│   │   ├── dashboard.py            # /api/dashboard
│   │   ├── documents.py            # /api/documents/*
│   │   ├── chat.py                 # /api/chat/*
│   │   ├── search.py               # /api/search
│   │   └── summaries.py            # /api/summaries/*
│   ├── services/
│   │   ├── database.py             # SQLite persistence (docs, chats, summaries, activity)
│   │   ├── document_processor.py   # PDF, DOCX, TXT extraction & chunking
│   │   ├── embedding_service.py    # Hugging Face Sentence Transformers
│   │   ├── vector_store.py         # Persistent ChromaDB client
│   │   ├── llm_service.py          # LangChain Gemini / OpenAI abstraction
│   │   ├── rag_service.py          # Grounded RAG orchestration
│   │   └── summary_service.py      # Single-pass & map-reduce document summarization
│   ├── utils/
│   │   ├── exceptions.py           # Domain exception classes
│   │   ├── file_utils.py           # File validation, sanitization, SHA-256 hashing
│   │   └── text_cleaner.py         # Unicode normalization & PDF artifact cleanup
│   └── tests/
│       ├── test_api.py             # FastAPI endpoint integration tests
│       └── test_pipeline.py        # Text cleaning & document processing tests
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── api/client.js           # Axios API client
        ├── components/             # Layout, UploadModal, StatusBadge
        ├── pages/                  # Landing, Dashboard, Documents & Search, Chat, Summaries
        └── utils/formatters.js
```

---

## Prerequisites

- **Python** 3.10+ (tested on Python 3.11)
- **Node.js** 18+ and **npm**
- A **Google Gemini API Key** (`GEMINI_API_KEY`) or **OpenAI API Key** (`OPENAI_API_KEY`)

---

## Setup & Running Locally

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the project root (or `backend/.env`):

```powershell
Copy-Item .env.example .env
```

Edit `.env` and add your API key:

```env
LLM_PROVIDER="gemini"
GEMINI_API_KEY="your-real-gemini-api-key"
GEMINI_MODEL="gemini-3.5-flash-lite"
```

Or switch to OpenAI:

```env
LLM_PROVIDER="openai"
OPENAI_API_KEY="your-real-openai-api-key"
OPENAI_MODEL="gpt-4o-mini"
```

### 2. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Start the FastAPI server from the project root:

```powershell
cd ..
.\backend\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

Interactive API docs will be available at `http://localhost:8000/docs`.

### 3. Frontend Setup

In a new terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status, LLM config check, ChromaDB chunk count |
| `GET` | `/api/dashboard` | KPI counts, recent documents, recent activity feed |
| `POST` | `/api/documents/upload` | Upload & index PDF, DOCX, or TXT (rejects duplicates) |
| `GET` | `/api/documents` | List all uploaded documents and statuses |
| `GET` | `/api/documents/{id}` | Get document metadata |
| `DELETE` | `/api/documents/{id}` | Delete document, file on disk, and ChromaDB chunks |
| `POST` | `/api/chat` | Ask a question via the RAG pipeline |
| `GET` | `/api/chat/conversations` | List conversation threads |
| `GET` | `/api/chat/conversations/{id}` | Retrieve conversation message history & citations |
| `DELETE` | `/api/chat/conversations/{id}` | Delete a conversation |
| `POST` | `/api/search` | Semantic vector search across uploaded documents |
| `POST` | `/api/summaries/{document_id}` | Generate (or regenerate) structured document summary |
| `GET` | `/api/summaries/{document_id}` | Fetch cached summary for a document |

---

## Running Backend Tests

From the project root:

```powershell
.\backend\.venv\Scripts\pytest.exe backend/tests -v
```

---

## Deploying on Render (Backend) + Vercel (Frontend)

### 1. Deploy the Backend on Render (Free Plan)

1. Push your repository to **GitHub**.
2. Open [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint** and select your repository.
3. Render reads [render.yaml](render.yaml) (`knowsphere-api`, `plan: free`, Docker runtime) and prompts for `GEMINI_API_KEY` (or `OPENAI_API_KEY` if using OpenAI).
4. Once live, verify `https://<your-render-service>.onrender.com/api/health`.

> **Render Free Tier Note:** Render Free has **512 MB RAM** and ephemeral storage (uploaded documents reset on container sleep/redeploy). The [Dockerfile](Dockerfile) installs CPU-only PyTorch and pre-caches `all-MiniLM-L6-v2` to keep the runtime as lean as possible.

### 2. Deploy the Frontend on Vercel

1. Open [vercel.com/new](https://vercel.com/new) and import the same GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Confirm Framework Preset is **Vite** (`npm run build`, output directory `dist`).
4. Under **Environment Variables**, add:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api`
5. Click **Deploy**. [frontend/vercel.json](frontend/vercel.json) handles React Router SPA rewrites automatically.

### 3. Lock Down CORS (Recommended)

Once Vercel provides your live domain (e.g. `https://knowsphere-ai.vercel.app`), update `CORS_ORIGINS` in your Render service **Environment** tab to that URL.

