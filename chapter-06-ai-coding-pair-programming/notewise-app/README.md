# NoteWise

NoteWise is a local teaching demo for studying from course material. It uses a
FastAPI API, a Next.js frontend, PostgreSQL with `pgvector`, and Gemini.

[Demo script and sample PDF](../../docs/demo/KICH_BAN_DEMO.md) ·
[Recorded demo and results](../../docs/demo/BAO_CAO_CHAY_DEMO.md)

## Local setup

Use Python 3.12, Node.js 20.9 or newer, and a PostgreSQL database with `pgvector`.
The commands below use PowerShell. Start in this `notewise-app` folder.

1. Copy `.env.example` to `.env` and set a unique `SECRET_KEY` of at least
   32 characters. Set `DATABASE_URL` to the database for this local app.
   Set `GOOGLE_API_KEY` to process materials and generate answers and quizzes.
2. With Docker, set `POSTGRES_PASSWORD` and use that same password in
   `DATABASE_URL`. Percent-encode reserved URL characters in the URL only.
   Run `docker compose up -d db`, then check `docker compose ps db` for health.
   With an existing PostgreSQL/pgvector instance, use its port and database
   credentials in `DATABASE_URL`. The database owner must have permission to
   enable the extension or an administrator can enable it before migration.
3. From `notewise-app`, install backend dependencies, initialize the schema,
   and start the API.

   ```powershell
   cd backend
   py -3.12 -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe -m alembic upgrade head
   .\.venv\Scripts\python.exe -m alembic current
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

4. Open another terminal in `notewise-app` and start the frontend.

   ```powershell
   cd frontend
   npm.cmd ci
   npm.cmd run dev -- --hostname 127.0.0.1
   ```

Open `http://localhost:3000/login`. The API and Swagger are at
`http://localhost:8000/` and `http://localhost:8000/docs`. The root API route
only verifies the process starts. Register and sign in to check the database.
For `http://127.0.0.1:3000`, include that exact origin in backend `CORS_ORIGINS`.
To run the build as a local demo, use `npm.cmd run build` and
`npm.cmd run start -- --hostname 127.0.0.1` in `frontend/`.

## Authentication

- `POST /api/v1/auth/register` accepts a JSON email/password and returns a bearer
  token plus the public user profile.
- `POST /api/v1/auth/token` accepts OAuth2 form fields `username` (email) and
  `password`, returning a bearer token.
- `GET /api/v1/auth/me` returns the authenticated user's public profile.

Set `SECRET_KEY` to a unique random value of at least 32 characters before using
authentication. After registration, the web app returns to the sign-in page.
The frontend keeps the sign-in token in per-tab `sessionStorage`
and sends it as a bearer token; logging out clears the local session.

## Material Hub

- `POST /api/v1/materials/upload` accepts a PDF or UTF-8 TXT file as multipart
  field `file`. Uploads are limited to 20 MiB by default and stored under
  `backend/storage/uploads/`.
- `GET /api/v1/materials/` lists only the signed-in user's documents.
- `DELETE /api/v1/materials/{id}` removes that user's document and stored file.
- PDF page references are retained on extracted chunks. Text is split into
  1000-character chunks with 200-character overlap and embedded using Gemini
  `gemini-embedding-001` at 768 dimensions before being stored in pgvector.

Set `GOOGLE_API_KEY` to enable processing. Without it, uploads are recorded as
failed and the API returns a clear service-unavailable response. Configure
`DOCUMENT_STORAGE_PATH` and `MAX_UPLOAD_SIZE_BYTES` for your deployment.
The Material Hub is available at `/dashboard/materials`.

## Document Q&A

- `POST /api/v1/rag/query` accepts a question and an optional `document_ids`
  filter and retrieves up to four ready chunks for the signed-in user. Gemini
  returns the answer and source numbers. The API keeps the valid references and
  returns the corresponding document titles, chunk indexes, page numbers, and excerpts.
- The chat interface is available at `/dashboard/chat`. Select at least one
  ready document; clicking a citation opens its source excerpt.
- The RAG search and answer generation both use `GOOGLE_API_KEY`. The endpoint
  reports a service-unavailable response when a required provider is not
  configured and does not fabricate an answer when no chunks match.

## AI Quiz Player

- `POST /api/v1/quizzes/generate` creates a 5- or 10-question quiz from a
  selected ready document, sampling source chunks across the document and
  retaining each question's chunk and page citation.
- `GET /api/v1/quizzes/` lists the signed-in user's quizzes and latest scores.
  `GET /api/v1/quizzes/{id}` returns player-safe questions without answer keys.
- `GET /api/v1/quizzes/{id}/latest-attempt` reads the user's latest submitted
  result. **Hôm nay** and **Bộ đề** use it to reopen the exact questions the
  learner got wrong or left blank. Review rounds stay in the current session
  and the latest full-deck score stays in PostgreSQL.
- `POST /api/v1/quizzes/{id}/submit` grades answers on the server, persists an
  attempt, and returns explanations with source document and page details.
- The player is available at `/dashboard/quiz`. Configure `GOOGLE_API_KEY` for
  Gemini-powered question generation.

## Guest demo, courses, and study plan

- Open `/demo` directly for the sample lesson. The sample quiz
  is graded by Next.js and runs without a database account or Gemini.
- Sign in and create a course in **Courses**. Choose **Upload to this course**
  to upload a PDF or TXT directly into it, or add a file from the Material Hub.
  From a ready course material, open Q&A or create a quiz with that file
  selected. Set an exam date and daily study budget in the course settings.
- Existing **Study Plan** links open a rolling seven-day plan up to the exam date. It uses
  the latest scored attempt per source page or passage and the learner's local
  time. Open the exact extracted source or start a three-question practice
  quiz. After submitting, return to the plan to see updated priority and the
  six latest results per section.
- This version adds Alembic revision `0006_study_courses`. Apply the
  migrations before starting this version against an existing database.

## Checks

In `backend/`, run:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m ruff check
```

In `frontend/`, run:

```powershell
npm.cmd run lint
npm.cmd run build
.\node_modules\.bin\playwright.cmd install chromium
.\node_modules\.bin\playwright.cmd test tests/dashboard.spec.ts tests/materials.spec.ts tests/metadata.spec.ts tests/quiz.spec.ts tests/study.spec.ts --project=chromium
```

The frontend command covers the NoteWise suite on Chromium. The repo also
contains a generic Playwright example that visits an external site.

Never commit `.env` or production credentials. Set `APP_ENV=production` and
provide a non-placeholder secret before deploying the API.

See the [Railway deployment guide](deploy/RAILWAY.md) for packaging the current
working tree, setting up a fresh pgvector database, and preserving uploaded PDFs.
