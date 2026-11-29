# WorkFlowHub

Minimal full-stack workflow app used to demonstrate CI/CD for SOFT806 Assignment 1 (Task 2).

- **Backend:** Django REST Framework (`backend/`): register, login, logout and CRUD for workflow items
- **Frontend:** React + Vite (`frontend/`)
- **Containers:** `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) and CircleCI (`.circleci/config.yml`)

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health/` | Health check |
| POST | `/api/auth/register/` | Create account `{username, email, password}` |
| POST | `/api/auth/login/` | Returns `{token, username}` |
| POST | `/api/auth/logout/` | Deletes the token |
| GET/POST | `/api/workflows/` | List (`?status=`) / create items |
| GET/PUT/PATCH/DELETE | `/api/workflows/{id}/` | Retrieve / edit / change status / delete |

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `DJANGO_SECRET_KEY` | backend | Secret key (stored as a CI secret) |
| `DJANGO_DEBUG` | backend | `True` only for local development |
| `DJANGO_ALLOWED_HOSTS` | backend | Allowed host names |
| `CORS_ALLOWED_ORIGINS` | backend | Frontend origins allowed to call the API |
| `VITE_API_URL` | frontend (build) | API base URL |

## Run with Docker

```bash
docker compose up --build
```

Frontend: http://localhost:3000 · API: http://localhost:8000/api/

## CI pipelines

Both pipelines run on every push and pull request: they install backend dependencies with pip, run the Django tests, and build the backend and frontend Docker images.

GitHub Actions also runs the Playwright end-to-end tests (`e2e` job) after the backend job passes. The Render deploy only runs once the backend, frontend and e2e jobs have all passed on `main`. The HTML test report is uploaded as the `playwright-report` artifact on each run.

## End-to-end tests (Playwright)

The tests in `frontend/e2e/` drive the real app in Chromium: register, log in and out, a wrong-password error, and create, edit, change status, filter and delete workflow items, plus a check that users only see their own items. Playwright starts the Django API (port 8000, separate `e2e.sqlite3` database) and the Vite dev server (port 5173) itself.

```bash
pip install -r backend/requirements.txt
cd frontend
npm ci
npx playwright install chromium
npm run test:e2e          # headless run
npm run test:e2e:ui       # interactive UI mode
npm run test:e2e:report   # open the last HTML report
```

If your Python command is not `python` (for example `python3` or a virtualenv), set `PYTHON` before running, e.g. `PYTHON=python3 npm run test:e2e`.
