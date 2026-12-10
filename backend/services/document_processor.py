from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

from docx import Document as DocxDocument
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader

from backend.utils.exceptions import DocumentProcessingError
from backend.utils.text_cleaner import clean_text


@dataclass
class ExtractedPage:
    page_number: Optional[int]
    text: str


@dataclass
class DocumentChunk:
    chunk_index: int
    text: str
    page_number: Optional[int]


class DocumentProcessorService:
    """Handles text extraction, cleaning, and chunking for PDF, DOCX, and TXT files."""

    def __init__(self, chunk_size: int = 1000, chunk_overlap: int = 200):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self.splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            length_function=len,
            separators=["\n\n", "\n", ". ", "? ", "! ", " ", ""],
        )

    def process_file(self, file_path: Path, file_type: str) -> tuple[int, List[DocumentChunk]]:
        """Run extraction -> cleaning -> chunking pipeline and return (page_count, chunks)."""
        pages = self.extract_and_clean(file_path, file_type)
        chunks = self.chunk_pages(pages)
        if not chunks:
            raise DocumentProcessingError(
                "No readable text content could be extracted from the uploaded document."
            )
        page_count = len(pages) if file_type == ".pdf" else max(1, len(pages))
        return page_count, chunks

    def extract_and_clean(self, file_path: Path, file_type: str) -> List[ExtractedPage]:
        ext = file_type.lower()
        if ext == ".pdf":
            return self._extract_pdf(file_path)
        if ext == ".docx":
            return self._extract_docx(file_path)
        if ext == ".txt":
            return self._extract_txt(file_path)
        raise DocumentProcessingError(f"Unsupported file type for processing: {file_type}")

    def _extract_pdf(self, file_path: Path) -> List[ExtractedPage]:
        try:
            reader = PdfReader(str(file_path))
            if reader.is_encrypted:
                raise DocumentProcessingError(
                    "Encrypted or password-protected PDF files are not supported."
                )
        except DocumentProcessingError:
            raise
        except Exception as exc:
            raise DocumentProcessingError(f"Failed to read PDF file: {exc}") from exc

        extracted_pages: List[ExtractedPage] = []
        for idx, page in enumerate(reader.pages, start=1):
            raw_text = page.extract_text() or ""
            cleaned = clean_text(raw_text)
            if cleaned:
                extracted_pages.append(ExtractedPage(page_number=idx, text=cleaned))

        if not extracted_pages:
            raise DocumentProcessingError(
                "PDF contains no extractable text (it may be scanned images without OCR)."
            )
        return extracted_pages

    def _extract_docx(self, file_path: Path) -> List[ExtractedPage]:
        try:
            doc = DocxDocument(str(file_path))
        except Exception as exc:
            raise DocumentProcessingError(f"Failed to read DOCX file: {exc}") from exc

        parts: List[str] = []
        for paragraph in doc.paragraphs:
            text = paragraph.text.strip()
            if text:
                parts.append(text)

        for table in doc.tables:
            for row in table.rows:
                row_cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_cells:
                    parts.append(" | ".join(row_cells))

        cleaned = clean_text("\n\n".join(parts))
        if not cleaned:
            raise DocumentProcessingError("DOCX file contains no readable text.")
        return [ExtractedPage(page_number=None, text=cleaned)]

    def _extract_txt(self, file_path: Path) -> List[ExtractedPage]:
        raw_bytes = file_path.read_bytes()
        text = None
        for encoding in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
            try:
                text = raw_bytes.decode(encoding)
                break
            except UnicodeDecodeError:
                continue

        if text is None:
            raise DocumentProcessingError("Unable to decode TXT file with supported encodings.")

        cleaned = clean_text(text)
        if not cleaned:
            raise DocumentProcessingError("TXT file contains no readable text.")
        return [ExtractedPage(page_number=None, text=cleaned)]

    def chunk_pages(self, pages: List[ExtractedPage]) -> List[DocumentChunk]:
        chunks: List[DocumentChunk] = []
        chunk_idx = 0
        for page in pages:
            split_texts = self.splitter.split_text(page.text)
            for chunk_text in split_texts:
                stripped = chunk_text.strip()
                if not stripped:
                    continue
                chunks.append(
                    DocumentChunk(
                        chunk_index=chunk_idx,
                        text=stripped,
                        page_number=page.page_number,
                    )
                )
                chunk_idx += 1
        return chunks
