# SecureQuery

**Ask questions about internal company documents, and only get answers from the documents you're allowed to read.**

### [Live demo: securequery.onrender.com](https://securequery.onrender.com/)

[![Live demo](https://img.shields.io/badge/live%20demo-securequery.onrender.com-4d6bff)](https://securequery.onrender.com/)

> The demo runs on a free host that sleeps when idle, so the first load can take up to a minute.

| Username | Role | Clearance | Department | Password |
|---|---|---|---|---|
| `alice` | Intern | Level 1 | none | `password123` |
| `bob` | Employee | Level 2 | none | `password123` |
| `carol` | HR | Level 3 | HR | `password123` |
| `dave` | Compliance | Level 4 | Compliance | `password123` |
| `root` | Admin | Level 5 | all | `password123` |


**Try it in 30 seconds**
1. Sign in as `alice` and ask *"What are the salary bands for senior engineers?"* The HR compensation document is never searched, so nothing from it appears.
2. Sign out, sign in as `carol` (HR) and ask the same question. The compensation document is returned and cited.
3. Sign in as `dave`. He has a higher clearance than Carol but isn't in HR, so he still can't see it.
4. Sign in as `root` to see the Access Control matrix, Admin Analytics and the Audit Log.

The live demo runs without an LLM API key, so it returns the most relevant passages with citations instead of a written answer (see [Optional LLM mode](#optional-llm-mode)).

## Screenshots

**Intern (alice) asks about salary bands: nothing from the HR documents comes back.**

<img width="1440" height="779" alt="Screenshot 2026-11-26 at 3 51 12 PM" src="https://github.com/user-attachments/assets/82b569c2-a335-4b08-8c9b-f39f18674694" />


**HR (carol) asks the same question: the compensation document is retrieved and cited.**
<img width="1440" height="779" alt="Screenshot 2026-11-26 at 3 51 45 PM" src="https://github.com/user-attachments/assets/d20e4d1e-f6fb-4636-aef0-f0ac7061431d" />


**Admin view: who can read which document.**

<img width="1440" height="781" alt="Screenshot 2026-11-26 at 3 52 34 PM" src="https://github.com/user-attachments/assets/de556302-a558-4b08-91fe-0d2eec40c665" />


---

## Why this project

Retrieval-augmented generation (RAG) over internal documents has an obvious risk: the assistant can surface text the asker was never cleared to see. Many demos try to solve this by telling the LLM *"don't reveal confidential documents"*, but that is only a request, and prompts can be tricked.

SecureQuery enforces permissions **in the database query that does the retrieval**. Documents a user isn't cleared for are never read, never sent to the model, and can't leak through the prompt.

## How access control works

- Every **document** has a minimum clearance level (1 to 5) and an optional department. No department means company-wide.
- Every **user** has a role, a clearance level and a list of departments.
- A document is visible only if the user's clearance is high enough **and** the document is company-wide or in one of the user's departments. Admins skip the department check.
- The rule is part of the same SQL query that runs the vector and keyword search, not a filter applied afterwards.
- Role and clearance are read from the database on every request, never trusted from the token, so changing someone's access takes effect immediately.
- Search filters (department, source, date range) are added on top of the access rule, so no combination of filters can reveal a restricted document.
- Asking for a restricted document by ID returns "not found", so its existence isn't revealed.
- If a user's access is later reduced, old answers in their history that used now-restricted documents are hidden.

## How it works

```
question --> FastAPI (JWT auth) --> load the user's role + clearance
                                       |
              hybrid search in PostgreSQL, with the access rule in the WHERE clause
              |- vector similarity (pgvector, cosine)
              '- full-text keyword search            --> reciprocal rank fusion
                                       |
                 top passages the user may read --> answer + citations
                                       |
                            saved to history + audit log
```

## Features

- **Ask AI:** hybrid search with citations, department / date / source filters, a "focus" setting (how many passages to use), follow-up suggestions, copy, good / not-useful feedback and bookmarks.
- **Source Library:** search and filter the documents you can read, open a document to see its indexed chunks, and upload new documents (HR, Compliance and Admin only).
- **Department Knowledge:** documents grouped by department.
- **Answer History:** searchable past answers with bookmarks.
- **Access Control:** each user sees their own access; admins see a roles table and a "who can read what" matrix.
- **Admin Analytics and Audit Log (admin only):** questions per day, response times, top documents, usage by user, and every question with the documents retrieved.

The Slack / Notion / Google Drive / Wiki / Docs buttons filter by a "source" label stored on each document. There are no live connectors to those services.

## Tech stack

Python, FastAPI, SQLAlchemy, PostgreSQL with pgvector, JWT (PyJWT) and bcrypt, React (Vite), Docker Compose, pytest. Deployed on Render ([live demo](https://securequery.onrender.com/)).

## Run it locally

You need Docker.

```bash
docker compose up --build
```

Then open http://localhost:8080 (API docs at http://localhost:8000/docs). The database is created and seeded with 8 sample documents for a fictional bank and the five demo users above.

Without Docker, start a PostgreSQL instance with the pgvector extension, then run `uvicorn app.main:app --reload` in `backend/` and `npm install && npm run dev` in `frontend/`.

### Optional LLM mode

With no API keys, SecureQuery uses a local hashed bag-of-words embedder and returns the best-matching passages. To get generated answers and semantic embeddings, set environment variables before starting:

```
OPENAI_API_KEY=...       # semantic embeddings and/or answers
ANTHROPIC_API_KEY=...    # answers (takes priority over OpenAI for generation)
```

If you change embedding providers, clear the database volume and re-ingest. LLM mode is optional and is not used in the live demo.

## Tests and evaluation

```bash
cd backend
pytest -q                  # 53 tests (needs PostgreSQL with pgvector; see DATABASE_URL in app/config.py)
python -m eval.run_eval    # retrieval and access-control eval
```

- The tests cross-check the SQL access rule against a plain-Python version for every user and question pair. They also cover upload permissions, document detail access, history redaction, and a negative control (an unfiltered search *does* leak) so the leak tests can actually fail.
- The eval uses 20 hand-written questions across the five demo users. All 11 answerable questions retrieved the correct document in the top 5, and 0 of 86 retrieved chunks came from a document the user wasn't allowed to read. It is a small set over 8 short documents, so it shows the pipeline works rather than serving as a retrieval benchmark.

## Project structure

```
backend/
  app/          FastAPI app: auth, access rule (acl.py), retrieval, ingest, LLM, routes
  data/         sample documents + manifest
  eval/         retrieval + access-control eval
  tests/        pytest suite
frontend/       React (Vite) UI, served by nginx in Docker
docker-compose.yml   local stack (Postgres/pgvector + API + UI)
render.yaml          Render blueprint used for the live demo
```

## API

`POST /auth/login` · `GET /me` · `POST /query` · `GET /history` · `PATCH /history/{id}` · `GET /documents` · `GET /documents/{id}` · `POST /documents` (HR, Compliance, Admin) · `GET /users`, `GET /audit` and `GET /analytics` (Admin)

## Limitations

- Demo credentials and seed users; no rate limiting, refresh tokens or SSO; the JWT is kept in `sessionStorage`; uploads aren't scanned for malware.
- The default embedder is lexical, not semantic. Use an embedding API key for semantic search.
- Access is set per document. Per-paragraph permissions aren't supported.
- There is no ANN index (HNSW/IVFFlat) on purpose: those indexes filter after the index scan, which can silently drop authorized results when the access rule is strict. An exact scan with `WHERE` is correct at this size. At scale, use pgvector's iterative scans or partition by clearance and department.
- Possible next steps: Ragas-based answer evaluation, a cross-encoder reranker, and Postgres row-level security as a second enforcement layer.
