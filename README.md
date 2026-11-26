# SecureQuery

A RAG assistant for internal documents where **access control is enforced inside the retrieval query**, so restricted text never reaches the LLM. Built for a bank-style setting: different roles, different clearance levels, different departments.

## How it works

```
question ──> FastAPI (JWT auth) ──> load user's role + clearance from DB
                                      │
                 hybrid search in Postgres, WITH the ACL in the WHERE clause
                 ├─ vector similarity (pgvector, cosine)
                 └─ keyword match (full-text search)   ──> reciprocal rank fusion
                                      │
                       top chunks the user may read ──> LLM ──> answer + citations
                                      │
                                 audit log row
```

**Access rule:** a document is visible if `user.clearance >= doc.min_clearance` AND the document is company-wide or in one of the user's departments (admins skip the department check).

**Why it's built this way**
- The filter is in the same SQL query as the vector search, not applied afterwards and not left to the prompt. "Please don't reveal HR docs" is a request; a `WHERE` clause is a guarantee.
- Role and clearance are read from the database on every request, never from the JWT, so revoking access works immediately.
- Retrieved text is treated as untrusted in the system prompt (prompt-injection hygiene), but the real protection is that restricted text is never fetched.
- No ANN index (HNSW/IVFFlat) on purpose. ANN indexes filter after the index scan, so a strict ACL can silently drop authorized results. An exact scan with `WHERE` is correct at this size. At scale you'd use pgvector's iterative scans, or partition the table by clearance/department.
- Runs fully offline with no API keys (hashed bag-of-words embedder + extractive answers) so tests and demos are free and deterministic. Set `OPENAI_API_KEY` for real embeddings and/or `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` for generated answers. If you switch embedding providers, wipe the DB volume and re-ingest.

## Run it

```bash
docker compose up --build        # UI on http://localhost:8080, API docs on http://localhost:8000/docs
```

Local dev: start Postgres with pgvector (`docker compose up db`), then
```bash
cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload
cd frontend && npm install && npm run dev
```

**Demo accounts** (password `password123`): `alice` intern (L1), `bob` employee (L2), `carol` HR (L3), `dave` compliance (L4), `root` admin (L5).
Try: ask "What are the salary bands for senior engineers?" as `alice`, then as `carol`. Then ask as `dave`: he has a higher clearance than Carol but is not in HR, so he still can't see it.

## Tests and eval

```bash
cd backend
pytest -q                 # 53 tests
python -m eval.run_eval   # hit@k and leak rate over eval/queries.json
```
- Tests cross-check the SQL filter against a plain-Python rule for every user x question pair, cover upload permissions and audit access, and include a negative control (an unfiltered search *does* leak) so the leak tests can actually fail.
- Eval on the included set: 11/11 authorized questions retrieve the right document in the top 5, 0 of 86 retrieved chunks were ones the user wasn't allowed to see.
- CI (GitHub Actions) runs both against a real pgvector Postgres.

## What's in the UI

Ask AI (source buttons, department / date / source filters, focus level, follow-ups, good/not-useful + bookmark), Source Library (search, filters, document viewer with indexed chunks, upload), Department Knowledge, Answer History (search, bookmarks, redaction if your access is later reduced), Access Control (roles table + who-can-read-what matrix), and for admins Admin Analytics and the Audit Log.

**About the Slack / Notion / Google Drive / Wikis / Docs buttons:** "source" is a label stored on each document, and the buttons are real filters on retrieval. There are **no live Slack, Notion or Drive connectors**. Don't describe this as an integration on a resume. Building one real connector (for example Google Drive ingestion) would be a strong extension.

Filters only narrow results: they're ANDed with the access rule, so no filter combination can reveal a restricted document (there's a test for it).

## API

`POST /auth/login` · `GET /me` · `POST /query` · `GET /history` · `PATCH /history/{id}` · `GET /documents` · `GET /documents/{id}` · `POST /documents` (hr/compliance/admin; non-admins can only upload to their own department, at or below their own clearance) · `GET /audit` and `GET /analytics` (admin)

## Honest limitations (know these before an interview)

- The eval set is small and hand-written, and the corpus is 7 short documents, so hit@5 is easy to hit. It shows the pipeline works, not that retrieval is state of the art. Don't quote it as a benchmark.
- Ragas (faithfulness / answer relevancy) is **not** included. Adding it is a good next step, but only list it on your resume once it's actually in the repo.
- The offline embedder is lexical, not semantic. Use OpenAI embeddings to get real semantic search.
- Not production-ready: demo credentials and seed users, no rate limiting, no refresh tokens or SSO, the JWT lives in sessionStorage, no malware scanning of uploads. Defense in depth would add Postgres row-level security.
- Chunk-level ACL is inherited from the document. Per-paragraph permissions aren't supported.

## Ideas to extend it (pick one and go deep)

1. Add Ragas faithfulness + context precision to `eval/` and report before/after for hybrid vs vector-only.
2. Add a cross-encoder reranker and measure it.
3. Postgres row-level security as a second enforcement layer.
4. Deploy it (Render/Railway/AWS) and put the live link on the resume.

## Resume bullets (edit to match what you actually ran)

- Built SecureQuery, a RAG assistant with role- and department-based document access enforced inside the pgvector retrieval query, so restricted content never reaches the LLM.
- Implemented hybrid search (pgvector + Postgres full-text, reciprocal rank fusion) with JWT auth, audit logging, and document upload with permission checks, using Python, FastAPI, PostgreSQL, React and Docker.
- Wrote 53 pytest tests (including a SQL-vs-reference access cross-check) and a retrieval eval showing 0 unauthorized chunks across 86 retrievals; CI via GitHub Actions.
