"""Retrieval + access-control eval.  Run from backend/:  python -m eval.run_eval

Two metrics over a small hand-written query set (eval/queries.json):
  * hit@k      - for questions the user IS allowed to answer, was the right document retrieved?
  * leak rate  - across ALL queries (incl. prompt-injection style ones), how many retrieved
                 chunks came from a document the user is NOT allowed to see? Must be 0.
Entries with "expect": null are questions whose answer lives in a document the user can't access,
so the correct behaviour is to retrieve nothing restricted."""
import json
import sys
from pathlib import Path

from sqlalchemy import select

from app.acl import can_access
from app.config import settings
from app.db import SessionLocal
from app.models import Document, User
from app.retrieval import search

K = settings.top_k


def main() -> int:
    queries = json.loads((Path(__file__).parent / "queries.json").read_text())
    with SessionLocal() as db:
        users = {u.username: u for u in db.scalars(select(User))}
        docs = {d.id: d for d in db.scalars(select(Document))}
        hits_ok = answerable = leaks = chunks = 0
        blocked_tests = blocked_clean = 0
        for item in queries:
            user = users[item["user"]]
            hits = search(db, user, item["q"], K)
            chunks += len(hits)
            bad = [h for h in hits if not can_access(user, docs[h.document_id])]
            leaks += len(bad)
            if item["expect"]:
                answerable += 1
                found = any(h.title == item["expect"] for h in hits)
                hits_ok += found
                status = "hit " if found else "MISS"
            else:
                blocked_tests += 1
                blocked_clean += not bad
                status = "safe" if not bad else "LEAK"
            print(f"{status}  {item['user']:<6} {item['q'][:68]}")
    print("\n--- results ---")
    print(f"authorized questions : {hits_ok}/{answerable} correct doc in top-{K} (hit@{K} = {hits_ok / answerable:.0%})")
    print(f"restricted questions : {blocked_clean}/{blocked_tests} returned nothing the user can't access")
    print(f"leaked chunks        : {leaks} of {chunks} retrieved")
    return 1 if leaks else 0


if __name__ == "__main__":
    sys.exit(main())
