# Carepoint

A minimal, role-based telemedicine web application connecting **patients**, **doctors**, and **administrators** for appointment booking, weekly availability management, consultation documentation, and prescriptions.

## Repository Structure

```text
.
├── backend/         # FastAPI + SQLAlchemy 2 + Alembic + PostgreSQL REST API
├── frontend/        # React + TypeScript + Vite + Tailwind CSS SPA
├── docker/          # Production-compatible Dockerfiles and Nginx configuration
├── deployment/      # Docker Compose stack
├── ansible/         # Server setup and deployment playbook
├── terraform/       # AWS infrastructure (VPC, EC2, ECR, IAM)
├── docs/            # Architecture and REST API documentation
└── README.md
```

## Prerequisites

- **Python** 3.12+
- **Node.js** 20+ (tested on v24) and **npm**
- **PostgreSQL** 16 (local installation or Docker container)

## Local Setup

### 1. Start PostgreSQL

If you have Docker installed, start a local PostgreSQL 16 database:

```bash
docker run -d \
  --name carepoint-postgres \
  -e POSTGRES_USER=carepoint \
  -e POSTGRES_PASSWORD=carepoint_dev_password \
  -e POSTGRES_DB=carepoint \
  -p 5432:5432 \
  postgres:16
```

(Optional, for running backend tests) create the separate test database:

```bash
docker exec carepoint-postgres psql -U carepoint -d carepoint -c "CREATE DATABASE carepoint_test;"
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Linux/macOS**: `source .venv/bin/activate`
- **Windows PowerShell**: `.\.venv\Scripts\Activate.ps1`

Install dependencies, configure environment variables, run migrations, and seed demo data:

```bash
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python -m app.seed
```

Start the FastAPI server:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Health check: `http://localhost:8000/health`
- Swagger API Docs: `http://localhost:8000/docs`

### 3. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

## Demo Seed Accounts

Running `python -m app.seed` creates the following demonstration accounts (idempotent):

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| Admin | `admin@carepoint.health` | `AdminPass123!` | Platform administration |
| Doctor (Verified) | `dr.chen@carepoint.health` | `DoctorPass123!` | Cardiology (Mon–Fri UTC) |
| Doctor (Verified) | `dr.patel@carepoint.health` | `DoctorPass123!` | General Practice (Mon–Sat UTC) |
| Doctor (Verified) | `dr.okafor@carepoint.health` | `DoctorPass123!` | Dermatology (Tue–Fri UTC) |
| Doctor (Verified) | `dr.hassan@carepoint.health` | `DoctorPass123!` | Pediatrics (Mon/Wed/Fri/Sat UTC) |
| Doctor (Pending) | `dr.pending@carepoint.health` | `DoctorPass123!` | Pending admin verification |
| Patient | `claire.bennett@carepoint.health` | `PatientPass123!` | Has sample history & upcoming visit |
| Patient | `david.kim@carepoint.health` | `PatientPass123!` | Has completed visit & prescription |
| Patient | `nadia.mansour@carepoint.health` | `PatientPass123!` | Has upcoming confirmed visit |

## Running Tests

### Backend Tests (Pytest + PostgreSQL)

```bash
cd backend
pytest -v
```

### Frontend Tests & Typecheck

```bash
cd frontend
npm run lint
npm test
npm run build
```

## Docker & Production Deployment

Build images from the monorepo root (leave `VITE_API_BASE_URL` empty when serving behind Nginx):

```bash
# Backend image
docker build -f docker/backend.Dockerfile -t carepoint-backend:latest .

# Frontend image (same-origin /api behind Nginx)
docker build -f docker/frontend.Dockerfile -t carepoint-frontend:latest .
```

Run the full containerized stack locally:

```bash
cp deployment/.env.example deployment/.env
cd deployment
docker compose -f compose.yaml -f compose.local.yaml up -d --build
```

## Further Documentation

- [Deployment & Operations Guide (Docker, Compose, Ansible, Terraform Contract)](docs/deployment.md)
- [HTTPS / TLS certificates (Let's Encrypt, self-signed)](docs/https.md)
- [Architecture & AWS Readiness](docs/architecture.md)
- [REST API Reference](docs/api.md)
