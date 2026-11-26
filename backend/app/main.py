import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .acl import acl_filter
from .auth import create_token, current_user, require_roles, verify_password
from .config import settings
from .db import SessionLocal, get_db, init_db
from .ingest import extract_text, ingest_document
from .llm import generate
from .models import AuditLog, Chunk, Document, User
from .retrieval import search
from .seed import seed

SOURCES = ["Slack", "Notion", "Google Drive", "Wiki", "Docs"]  # labels on documents, not live connectors


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    if settings.seed_on_start:
        with SessionLocal() as db:
            seed(db)
    yield


app = FastAPI(title="SecureQuery", lifespan=lifespan)


def user_dict(u: User) -> dict:
    return {"username": u.username, "role": u.role, "clearance": u.clearance, "departments": u.departments}


def doc_dict(d: Document, chunks: int) -> dict:
    return {"id": d.id, "title": d.title, "min_clearance": d.min_clearance, "department": d.department,
            "source": d.source, "chunks": chunks, "created_at": d.created_at}


@app.post("/auth/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == form.username))
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(401, "Wrong username or password")
    return {"access_token": create_token(user), "token_type": "bearer", "user": user_dict(user)}


@app.get("/me")
def me(user: User = Depends(current_user)):
    return user_dict(user)


class QueryIn(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    k: int = Field(5, ge=1, le=10)
    department: str | None = Field(None, max_length=64)
    source: str | None = Field(None, max_length=32)
    days: int | None = Field(None, ge=1, le=3650)


@app.post("/query")
def query(body: QueryIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    t0 = time.perf_counter()
    hits = search(db, user, body.question, body.k, department=body.department, source=body.source, days=body.days)
    answer = generate(body.question, hits)
    elapsed = int((time.perf_counter() - t0) * 1000)
    citations = [{"n": i, "document_id": h.document_id, "title": h.title, "snippet": h.content[:240]}
                 for i, h in enumerate(hits, 1)]
    row = AuditLog(user_id=user.id, username=user.username, question=body.question,
                   doc_ids=sorted({h.document_id for h in hits}), answer=answer, citations=citations, elapsed_ms=elapsed)
    db.add(row)
    db.commit()
    return {"id": row.id, "answer": answer, "elapsed_ms": elapsed, "citations": citations}


def history_dict(r: AuditLog, visible_ids: set[int]) -> dict:
    # If the user's access has since been reduced, old answers built from now-restricted docs are hidden.
    redacted = not set(r.doc_ids or []) <= visible_ids
    return {"id": r.id, "question": r.question, "answer": None if redacted else r.answer,
            "citations": [] if redacted else (r.citations or []), "elapsed_ms": r.elapsed_ms,
            "feedback": r.feedback, "bookmarked": r.bookmarked, "redacted": redacted, "at": r.created_at}


@app.get("/history")
def history(q: str | None = None, bookmarked: bool = False, user: User = Depends(current_user),
            db: Session = Depends(get_db)):
    stmt = select(AuditLog).where(AuditLog.user_id == user.id, AuditLog.answer.is_not(None))
    if q:
        stmt = stmt.where(AuditLog.question.ilike(f"%{q}%"))
    if bookmarked:
        stmt = stmt.where(AuditLog.bookmarked.is_(True))
    rows = db.scalars(stmt.order_by(AuditLog.id.desc()).limit(100)).all()
    visible = set(db.scalars(select(Document.id).where(acl_filter(user))))
    return [history_dict(r, visible) for r in rows]


class FeedbackIn(BaseModel):
    feedback: Literal["good", "bad", "none"] | None = None
    bookmarked: bool | None = None


@app.patch("/history/{item_id}")
def update_history(item_id: int, body: FeedbackIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row = db.get(AuditLog, item_id)
    if not row or row.user_id != user.id:
        raise HTTPException(404, "Not found")
    if body.feedback is not None:
        row.feedback = None if body.feedback == "none" else body.feedback
    if body.bookmarked is not None:
        row.bookmarked = body.bookmarked
    db.commit()
    return {"feedback": row.feedback, "bookmarked": row.bookmarked}


@app.get("/documents")
def list_documents(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Document, func.count(Chunk.id)).outerjoin(Chunk, Chunk.document_id == Document.id)
        .where(acl_filter(user)).group_by(Document.id).order_by(Document.title)
    ).all()
    return [doc_dict(d, n) for d, n in rows]


@app.get("/documents/{doc_id}")
def get_document(doc_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    doc = db.scalar(select(Document).where(Document.id == doc_id, acl_filter(user)))
    if not doc:  # 404, not 403: don't reveal that a restricted document exists
        raise HTTPException(404, "Document not found")
    chunks = db.scalars(select(Chunk).where(Chunk.document_id == doc.id).order_by(Chunk.position)).all()
    return {**doc_dict(doc, len(chunks)), "text_chunks": [{"position": c.position, "content": c.content} for c in chunks]}


@app.post("/documents", status_code=201)
def upload_document(
    file: UploadFile = File(...),
    title: str = Form(..., max_length=200),
    min_clearance: int = Form(..., ge=1, le=5),
    department: str | None = Form(None),
    source: str = Form("Docs"),
    user: User = Depends(require_roles("hr", "compliance", "admin")),
    db: Session = Depends(get_db),
):
    if not (file.filename or "").lower().endswith((".pdf", ".txt", ".md")):
        raise HTTPException(400, "Only .pdf, .txt and .md files are supported")
    if source not in SOURCES:
        raise HTTPException(400, "Unknown source")
    if user.role != "admin":
        # Non-admins may only publish into their own department, at or below their own clearance.
        if department not in (user.departments or []):
            raise HTTPException(403, "You can only upload to your own department")
        if min_clearance > user.clearance:
            raise HTTPException(403, "You can't set a clearance level above your own")
    data = file.file.read(10 * 1024 * 1024 + 1)
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(413, "File is larger than 10 MB")
    if db.scalar(select(Document.id).where(Document.title == title)):
        raise HTTPException(409, "A document with that title already exists")
    try:
        doc = ingest_document(db, title=title, text=extract_text(file.filename, data), min_clearance=min_clearance,
                              department=department or None, uploaded_by=user.id, source=source)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"id": doc.id, "title": doc.title}


@app.get("/users")
def list_users(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    return [user_dict(u) for u in db.scalars(select(User).order_by(User.clearance, User.username))]


@app.get("/audit")
def audit(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    rows = db.scalars(select(AuditLog).order_by(AuditLog.id.desc()).limit(100)).all()
    return [{"user": r.username, "question": r.question, "doc_ids": r.doc_ids, "at": r.created_at} for r in rows]


@app.get("/analytics")
def analytics(days: int = 14, user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    days = max(1, min(days, 90))
    today = datetime.now(timezone.utc).date()
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows = db.scalars(select(AuditLog).where(AuditLog.created_at >= since).order_by(AuditLog.id)).all()
    titles = dict(db.execute(select(Document.id, Document.title)).all())
    per_day = {(today - timedelta(days=i)).isoformat(): 0 for i in range(days - 1, -1, -1)}
    by_user: dict[str, int] = {}
    doc_hits: dict[int, int] = {}
    for r in rows:
        per_day[r.created_at.date().isoformat()] = per_day.get(r.created_at.date().isoformat(), 0) + 1
        by_user[r.username] = by_user.get(r.username, 0) + 1
        for d in set(r.doc_ids or []):
            doc_hits[d] = doc_hits.get(d, 0) + 1
    timed = [r.elapsed_ms for r in rows if r.elapsed_ms is not None]
    return {
        "total": len(rows),
        "users": len(by_user),
        "avg_ms": int(sum(timed) / len(timed)) if timed else 0,
        "unanswered": sum(1 for r in rows if not r.doc_ids),
        "helpful": sum(1 for r in rows if r.feedback == "good"),
        "not_useful": sum(1 for r in rows if r.feedback == "bad"),
        "per_day": [{"date": k, "count": v} for k, v in per_day.items()],
        "top_docs": [{"id": i, "title": titles.get(i, f"#{i}"), "count": c}
                     for i, c in sorted(doc_hits.items(), key=lambda x: -x[1])[:6]],
        "by_user": [{"user": u, "count": c} for u, c in sorted(by_user.items(), key=lambda x: -x[1])],
        "recent": [{"user": r.username, "question": r.question, "at": r.created_at} for r in rows[-8:][::-1]],
    }


@app.get("/health")
def health():
    return {"ok": True}
