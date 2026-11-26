import io
import re

from sqlalchemy.orm import Session

from .embeddings import embed
from .models import Chunk, Document


def extract_text(filename: str, data: bytes) -> str:
    if filename.lower().endswith(".pdf"):
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        return "\n\n".join((p.extract_text() or "") for p in reader.pages)
    return data.decode("utf-8", errors="ignore")


def _windows(text: str, size: int, overlap: int) -> list[str]:
    step = max(size - overlap, 1)
    return [text[i : i + size] for i in range(0, len(text), step)]


def chunk_text(text: str, size: int = 900, overlap: int = 150) -> list[str]:
    """Paragraph-aware chunking with a character overlap between neighbouring chunks."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    pieces: list[str] = []
    for p in paras:
        pieces.extend(_windows(p, size, overlap) if len(p) > size else [p])
    chunks, cur = [], ""
    for p in pieces:
        if cur and len(cur) + len(p) + 2 > size:
            chunks.append(cur)
            cur = cur[-overlap:] + "\n\n" + p
        else:
            cur = f"{cur}\n\n{p}" if cur else p
    if cur:
        chunks.append(cur)
    return chunks


def ingest_document(db: Session, *, title: str, text: str, min_clearance: int,
                    department: str | None, uploaded_by: int | None, source: str = "Docs") -> Document:
    chunks = chunk_text(text)
    if not chunks:
        raise ValueError("document has no extractable text")
    doc = Document(title=title, min_clearance=min_clearance, department=department, source=source, uploaded_by=uploaded_by)
    db.add(doc)
    db.flush()
    for start in range(0, len(chunks), 64):
        batch = chunks[start : start + 64]
        for i, (content, vec) in enumerate(zip(batch, embed(batch))):
            db.add(Chunk(document_id=doc.id, position=start + i, content=content, embedding=vec))
    db.commit()
    return doc
