import re
import unicodedata


def clean_text(text: str) -> str:
    """
    Normalize and clean extracted document text while preserving paragraph structure.

    Steps:
    1. Unicode NFKC normalization.
    2. Strip null bytes and non-printable control characters (keeping newline/tab).
    3. Rejoin words broken by hyphenated line wraps (common in PDFs).
    4. Normalize line endings, collapse repeated horizontal whitespace, and cap blank lines.
    """
    if not text:
        return ""

    normalized = unicodedata.normalize("NFKC", text)
    normalized = normalized.replace("\r\n", "\n").replace("\r", "\n")

    # Remove control chars except \n and \t
    normalized = "".join(
        ch for ch in normalized if ch in ("\n", "\t") or unicodedata.category(ch)[0] != "C"
    )

    # Fix hyphenated line-breaks (e.g. "know-\nledge" -> "knowledge")
    normalized = re.sub(r"([A-Za-z])-\n([A-Za-z])", r"\1\2", normalized)

    # Collapse tabs and multiple spaces on each line
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in normalized.split("\n")]
    cleaned = "\n".join(lines)

    # Collapse 3+ consecutive newlines into double newlines
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)

    return cleaned.strip()
