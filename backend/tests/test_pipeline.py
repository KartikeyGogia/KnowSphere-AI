from pathlib import Path

import pytest
from docx import Document as DocxDocument

from backend.services.document_processor import DocumentProcessorService
from backend.services.embedding_service import EmbeddingService
from backend.utils.exceptions import DocumentProcessingError, LLMConfigurationError
from backend.utils.text_cleaner import clean_text


def build_minimal_pdf(pages_text: list[str]) -> bytes:
    """Build a valid multi-page PDF 1.4 byte payload using Helvetica Type1 font."""
    objects: list[bytes] = []

    # 1: Catalog, 2: Pages (populated after page ids known)
    page_ids = []
    content_ids = []
    font_id = 3 + len(pages_text) * 2

    for idx in range(len(pages_text)):
        page_ids.append(3 + idx * 2)
        content_ids.append(4 + idx * 2)

    kids_ref = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects.append(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    objects.append(
        f"2 0 obj\n<< /Type /Pages /Kids [{kids_ref}] /Count {len(pages_text)} >>\nendobj\n".encode("ascii")
    )

    for idx, text in enumerate(pages_text):
        escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        stream = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("latin-1")
        pid = page_ids[idx]
        cid = content_ids[idx]
        objects.append(
            (
                f"{pid} 0 obj\n"
                f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                f"/Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {cid} 0 R >>\n"
                f"endobj\n"
            ).encode("ascii")
        )
        objects.append(
            f"{cid} 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("ascii")
            + stream
            + b"\nendstream\nendobj\n"
        )

    objects.append(
        f"{font_id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n".encode("ascii")
    )

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(pdf)


def test_clean_text_normalizes_hyphenation_and_whitespace():
    raw = "KnowSphere  AI\x00   uses know-\nledge graphs.\r\n\r\n\r\nSecond\t\tparagraph."
    cleaned = clean_text(raw)
    assert "knowledge graphs." in cleaned
    assert "\x00" not in cleaned
    assert "\n\n\n" not in cleaned
    assert "Second paragraph." in cleaned


def test_txt_extraction_and_chunking(tmp_path: Path):
    sample = tmp_path / "architecture.txt"
    content = ("Retrieval-Augmented Generation grounds LLM outputs in retrieved context. " * 25).strip()
    sample.write_text(content, encoding="utf-8")

    processor = DocumentProcessorService(chunk_size=300, chunk_overlap=50)
    page_count, chunks = processor.process_file(sample, ".txt")

    assert page_count == 1
    assert len(chunks) >= 3
    assert chunks[0].chunk_index == 0
    assert chunks[0].page_number is None


def test_docx_extraction(tmp_path: Path):
    docx_path = tmp_path / "policy.docx"
    doc = DocxDocument()
    doc.add_heading("Security Policy", level=1)
    doc.add_paragraph("All API keys must be stored exclusively in environment variables.")
    doc.save(str(docx_path))

    processor = DocumentProcessorService(chunk_size=500, chunk_overlap=50)
    page_count, chunks = processor.process_file(docx_path, ".docx")

    assert page_count >= 1
    assert len(chunks) == 1
    assert "environment variables" in chunks[0].text


def test_pdf_extraction_preserves_page_numbers(tmp_path: Path):
    pdf_path = tmp_path / "handbook.pdf"
    pdf_path.write_bytes(
        build_minimal_pdf(
            [
                "Page one introduces KnowSphere AI document ingestion.",
                "Page two details ChromaDB cosine similarity retrieval.",
            ]
        )
    )

    processor = DocumentProcessorService(chunk_size=500, chunk_overlap=50)
    page_count, chunks = processor.process_file(pdf_path, ".pdf")

    assert page_count == 2
    assert len(chunks) == 2
    assert chunks[0].page_number == 1
    assert "document ingestion" in chunks[0].text
    assert chunks[1].page_number == 2
    assert "cosine similarity" in chunks[1].text


def test_empty_txt_raises_processing_error(tmp_path: Path):
    empty_file = tmp_path / "empty.txt"
    empty_file.write_text("   \n\t  ", encoding="utf-8")

    processor = DocumentProcessorService()
    with pytest.raises(DocumentProcessingError):
        processor.process_file(empty_file, ".txt")


def test_onnx_embedding_backend_produces_384_dim_vectors():
    svc = EmbeddingService(backend="onnx")
    vecs = svc.embed_texts(["KnowSphere AI retrieves document chunks."])
    q_vec = svc.embed_query("document chunks")
    assert len(vecs) == 1
    assert len(vecs[0]) == 384
    assert len(q_vec) == 384


def test_gemini_embedding_backend_requires_api_key():
    svc = EmbeddingService(backend="gemini", gemini_api_key="")
    with pytest.raises(LLMConfigurationError):
        svc.embed_query("hello")
