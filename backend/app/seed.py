import json
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .auth import hash_password
from .ingest import ingest_document
from .models import Document, User

DATA = Path(__file__).resolve().parent.parent / "data"
DEMO_PASSWORD = "password123"  # demo only

USERS = [
    ("alice", "intern", 1, []),
    ("bob", "employee", 2, []),
    ("carol", "hr", 3, ["HR"]),
    ("dave", "compliance", 4, ["Compliance"]),
    ("root", "admin", 5, []),
]


def seed(db: Session) -> None:
    if not db.scalar(select(func.count(User.id))):
        for name, role, clearance, depts in USERS:
            db.add(User(username=name, password_hash=hash_password(DEMO_PASSWORD),
                        role=role, clearance=clearance, departments=depts))
        db.commit()
    existing = {d.title: d for d in db.scalars(select(Document))}
    for entry in json.loads((DATA / "manifest.json").read_text()):
        src = entry.get("source", "Docs")
        if entry["title"] in existing:
            existing[entry["title"]].source = src  # backfill for databases from an older version
            continue
        text = (DATA / "docs" / entry["file"]).read_text()
        ingest_document(db, title=entry["title"], text=text, min_clearance=entry["min_clearance"],
                        department=entry["department"], uploaded_by=None, source=src)
    db.commit()
