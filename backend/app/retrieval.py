import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from .acl import acl_filter
from .embeddings import embed
from .models import Chunk, Document, User


@dataclass
class Hit:
    chunk_id: int
    document_id: int
    title: str
    content: str
    score: float


def search(db: Session, user: User, query: str, k: int = 5, *, department: str | None = None,
           source: str | None = None, days: int | None = None) -> list[Hit]:
    """Hybrid search (vector + keyword, fused with reciprocal rank fusion).

    The ACL predicate is part of BOTH queries, so restricted chunks are never read
    out of the database for this user, never reach the LLM, and can't leak via the prompt."""
    conds = [acl_filter(user)]  # filters below are ANDed on top, so they can never widen access
    if department:
        conds.append(Document.department.is_(None) if department == "Company-wide" else Document.department == department)
    if source:
        conds.append(Document.source == source)
    if days:
        conds.append(Document.created_at >= datetime.now(timezone.utc) - timedelta(days=days))
    acl = and_(*conds)
    cols = (Chunk.id, Chunk.document_id, Document.title, Chunk.content)
    pool = k * 4

    qvec = embed([query])[0]
    vec_rows = db.execute(
        select(*cols).join(Document, Document.id == Chunk.document_id)
        .where(acl).order_by(Chunk.embedding.cosine_distance(qvec)).limit(pool)
    ).all()

    kw_rows = []
    terms = [t for t in re.findall(r"[a-z0-9]+", query.lower()) if len(t) > 2]
    if terms:
        tsq = func.to_tsquery("english", " | ".join(terms))
        tsv = func.to_tsvector("english", Chunk.content)
        kw_rows = db.execute(
            select(*cols).join(Document, Document.id == Chunk.document_id)
            .where(acl, tsv.op("@@")(tsq)).order_by(func.ts_rank_cd(tsv, tsq).desc()).limit(pool)
        ).all()

    scores: dict[int, float] = {}
    rows = {}
    for result in (vec_rows, kw_rows):
        for rank, r in enumerate(result):
            scores[r.id] = scores.get(r.id, 0.0) + 1.0 / (60 + rank + 1)
            rows[r.id] = r
    top = sorted(scores, key=scores.get, reverse=True)[:k]
    return [Hit(rows[i].id, rows[i].document_id, rows[i].title, rows[i].content, scores[i]) for i in top]
