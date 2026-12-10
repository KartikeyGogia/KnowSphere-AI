import io
from pathlib import Path

import pytest
from docx import Document as DocxDocument
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.dependencies import build_services
from backend.main import create_app
from backend.tests.test_pipeline import build_minimal_pdf


@pytest.fixture()
def client(tmp_path: Path):
    test_settings = Settings(
        LLM_PROVIDER="gemini",
        GEMINI_API_KEY="",
        OPENAI_API_KEY="",
        UPLOAD_DIR=str(tmp_path / "uploads"),
        CHROMA_PERSIST_DIR=str(tmp_path / "chroma_db"),
        CHROMA_COLLECTION_NAME="test_knowsphere_docs",
        DATABASE_PATH=str(tmp_path / "test.db"),
        CHUNK_SIZE=400,
        CHUNK_OVERLAP=50,
        RELEVANCE_SCORE_THRESHOLD=0.20,
    )
    app = create_app()
    app.state.services = build_services(test_settings)
    with TestClient(app) as test_client:
        yield test_client


def _make_docx_bytes(text: str) -> bytes:
    doc = DocxDocument()
    doc.add_paragraph(text)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_health_endpoint(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["app_name"] == "KnowSphere AI"
    assert body["vector_store_chunks"] == 0


def test_upload_unsupported_and_empty_files(client: TestClient):
    bad_ext = client.post(
        "/api/documents/upload",
        files={"file": ("malware.exe", b"binary", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400
    assert "Unsupported file format" in bad_ext.json()["detail"]

    empty_txt = client.post(
        "/api/documents/upload",
        files={"file": ("empty.txt", b"", "text/plain")},
    )
    assert empty_txt.status_code == 400


def test_document_lifecycle_search_and_deduplication(client: TestClient):
    content = (
        "KnowSphere AI uses Hugging Face Sentence Transformers (all-MiniLM-L6-v2) "
        "to generate dense embeddings and stores them in persistent ChromaDB collections. "
        "It prevents duplicate ingestion using SHA-256 content hashes."
    ).encode("utf-8")

    # 1. Upload TXT document
    upload_res = client.post(
        "/api/documents/upload",
        files={"file": ("knowsphere_overview.txt", content, "text/plain")},
    )
    assert upload_res.status_code == 201
    doc = upload_res.json()
    assert doc["status"] == "ready"
    assert doc["chunk_count"] >= 1
    doc_id = doc["id"]

    # 2. Duplicate upload should return 409 Conflict
    dup_res = client.post(
        "/api/documents/upload",
        files={"file": ("knowsphere_copy.txt", content, "text/plain")},
    )
    assert dup_res.status_code == 409

    # 3. Upload DOCX document
    docx_bytes = _make_docx_bytes(
        "Quarterly Engineering Report: Latency decreased by 42% after deploying vector caching."
    )
    docx_res = client.post(
        "/api/documents/upload",
        files={
            "file": (
                "q3_report.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert docx_res.status_code == 201

    # 4. List documents & verify dashboard counts
    list_res = client.get("/api/documents")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 2

    dash_res = client.get("/api/dashboard")
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert dash["total_documents"] == 2
    assert dash["ready_documents"] == 2
    assert dash["total_chunks"] >= 2

    # 5. Semantic search should rank relevant chunk first
    search_res = client.post(
        "/api/search",
        json={"query": "How does KnowSphere store embeddings and prevent duplicates?", "top_k": 3},
    )
    assert search_res.status_code == 200
    hits = search_res.json()["results"]
    assert len(hits) >= 1
    assert hits[0]["document_name"] == "knowsphere_overview.txt"
    assert hits[0]["score"] > 0.2

    # 6. Chat query with unrelated topic returns graceful insufficient-context message
    unrelated_chat = client.post(
        "/api/chat",
        json={"query": "What is the recipe for chocolate soufflé with saffron?"},
    )
    assert unrelated_chat.status_code == 200
    unrelated_body = unrelated_chat.json()
    assert unrelated_body["has_sufficient_context"] is False
    assert "could not find relevant information" in unrelated_body["assistant_message"]["content"].lower()

    # 7. Chat query with matching context fails cleanly with 503 when API key is not configured
    relevant_chat = client.post(
        "/api/chat",
        json={"query": "Which embedding model does KnowSphere AI use?"},
    )
    assert relevant_chat.status_code == 503
    assert "GEMINI_API_KEY" in relevant_chat.json()["detail"]

    # 8. Delete document and verify ChromaDB chunks & metadata removed
    del_res = client.delete(f"/api/documents/{doc_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted_chunks"] >= 1

    after_list = client.get("/api/documents").json()
    assert after_list["total"] == 1


def test_pdf_upload_and_page_level_citations_in_search(client: TestClient):
    pdf_bytes = build_minimal_pdf(
        [
            "Employee onboarding begins with security training in week one.",
            "Remote work stipends cover ergonomic desks and high-speed internet.",
        ]
    )
    upload_res = client.post(
        "/api/documents/upload",
        files={"file": ("hr_handbook.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload_res.status_code == 201
    doc = upload_res.json()
    assert doc["file_type"] == "PDF"
    assert doc["page_count"] == 2
    assert doc["chunk_count"] == 2

    search_res = client.post(
        "/api/search",
        json={"query": "What does the remote work stipend cover?", "top_k": 2},
    )
    assert search_res.status_code == 200
    hits = search_res.json()["results"]
    assert len(hits) >= 1
    assert hits[0]["document_name"] == "hr_handbook.pdf"
    assert hits[0]["page_number"] == 2


def test_spa_routes_and_unknown_api_404(client: TestClient):
    from backend.main import FRONTEND_DIST_DIR

    # Unknown API routes must still return JSON 404 even when frontend/dist exists
    bad_api = client.get("/api/does-not-exist")
    assert bad_api.status_code == 404

    if (FRONTEND_DIST_DIR / "index.html").is_file():
        assert bad_api.json()["detail"] == "API endpoint not found."
        root_res = client.get("/")
        assert root_res.status_code == 200
        assert "text/html" in root_res.headers["content-type"]

        dash_res = client.get("/dashboard")
        assert dash_res.status_code == 200
        assert "text/html" in dash_res.headers["content-type"]
    else:
        root_res = client.get("/")
        assert root_res.status_code == 200
        assert root_res.json()["status"] == "running"
