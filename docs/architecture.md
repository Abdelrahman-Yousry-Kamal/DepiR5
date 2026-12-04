# Carepoint Architecture

## Overview
Carepoint is a stateless, layered telemedicine platform separating a React/TypeScript SPA from a FastAPI REST backend backed by PostgreSQL.

```
[ React + Vite SPA ]  --- REST JSON (JWT Bearer) --->  [ FastAPI API (Stateless) ]  --->  [ PostgreSQL ]
                                                                 |
                                                                 +--> [ StorageBackend Abstraction (Local / S3) ]
```

## Backend Layers (`backend/app/`)
- **`core/`**: Environment configuration (`pydantic-settings`), SQLAlchemy engine/session factory, Argon2id password hashing + stateless PyJWT utilities, domain exceptions, and the pluggable `StorageBackend` interface (`LocalStorageBackend` for dev, `S3StorageBackend` ready for AWS S3).
- **`models/`**: SQLAlchemy 2 declarative models (`User`, `Patient`, `Doctor`, `Availability`, `Appointment`, `ConsultationNote`, `Prescription`, `PrescriptionItem`) with explicit foreign keys, check constraints, and indexes.
- **`schemas/`**: Pydantic v2 request/response contracts with UTC datetime normalization and pagination envelopes.
- **`dependencies/`**: Request-scoped database sessions (`get_db`) and role-enforcing authentication dependencies (`get_current_user`, `require_roles`, `get_current_patient`, `get_current_doctor`).
- **`services/`**: Pure business logic and transaction boundaries (including `SELECT ... FOR UPDATE` row locking on doctor records during booking to prevent double-booking races).
- **`routers/`**: Thin HTTP endpoints delegating exclusively to services.

## Database Integrity & Booking Safety
- All timestamps are stored as `TIMESTAMP WITH TIME ZONE` in UTC.
- Weekly `availability` windows (`day_of_week`, `start_time`, `end_time`) are validated against overlaps when created and checked against candidate UTC appointment intervals on booking.
- Appointments cannot be booked in the past, cannot be booked with unverified or inactive doctors, and cannot overlap existing `pending` or `confirmed` appointments for either the doctor or patient.
- A partial unique index (`uq_appointments_doctor_active_start`) reinforces concurrent booking safety at the database layer while preserving cancelled/completed history.

## AWS Compatibility
- **Stateless API**: Authentication uses signed JWTs; no server-side session memory or local persistent disk writes.
- **Environment-Driven Config**: `DATABASE_URL`, `CORS_ORIGINS`, `JWT_SECRET_KEY`, `STORAGE_BACKEND`, and `VITE_API_BASE_URL` cleanly separate code from environment.
- **Health Probe**: `GET /health` checks PostgreSQL connectivity for ALB/ECS target health checks.
- **Externalized Storage**: `app/core/storage.py` encapsulates file persistence behind `StorageBackend` so S3 (`AWS_S3_BUCKET`, `AWS_REGION`) can be enabled without altering business logic.
