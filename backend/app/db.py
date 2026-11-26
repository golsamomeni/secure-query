from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as db:
        yield db


def init_db() -> None:
    from . import models  # noqa: F401  (registers tables)

    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
    Base.metadata.create_all(engine)
    with engine.begin() as conn:
        # Keyword half of hybrid search.
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS chunks_fts "
            "ON chunks USING gin (to_tsvector('english', content))"
        ))
        # Upgrade path for databases created by an earlier version (no Alembic in this demo).
        conn.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS source VARCHAR(32) NOT NULL DEFAULT 'Docs'"))
        conn.execute(text(
            "ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS answer TEXT, ADD COLUMN IF NOT EXISTS citations JSONB, "
            "ADD COLUMN IF NOT EXISTS elapsed_ms INTEGER, ADD COLUMN IF NOT EXISTS feedback VARCHAR(8), "
            "ADD COLUMN IF NOT EXISTS bookmarked BOOLEAN NOT NULL DEFAULT false"))
        # NOTE: no HNSW/IVFFlat index on purpose. ANN indexes filter *after*
        # the index scan, so a strict ACL filter can silently drop authorized
        # results. Exact scan + WHERE is correct; see README for scaling options.
