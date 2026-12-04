# Carepoint REST API Reference

Interactive OpenAPI/Swagger documentation is available at `/docs` (and ReDoc at `/redoc`) when running the backend server.

## Health
- `GET /health` — Verifies API and PostgreSQL database connectivity.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a `patient` (default) or `doctor` (requires `specialty` and `license_number`, initialized as `pending` verification).
- `POST /api/auth/login` — Authenticate with email/password and receive a Bearer JWT.
- `GET /api/auth/me` — Retrieve authenticated user profile.
- `PATCH /api/auth/me` — Update personal/profile fields for the authenticated user.

## Doctors (`/api/doctors`)
- `GET /api/doctors` — Paginated directory of verified, active doctors (`page`, `page_size`, `search`, `specialty`).
- `GET /api/doctors/specialties` — Distinct specialties among verified doctors.
- `GET /api/doctors/{id}` — Public profile & weekly availability of a verified doctor.
- `GET /api/doctors/{id}/availability` — Weekly UTC availability windows for a verified doctor.
- `GET /api/doctors/{id}/slots?date=YYYY-MM-DD&duration=30` — Computed concrete UTC slots for a date excluding past and booked slots.
- `GET /api/doctors/me/availability` — Authenticated doctor's weekly schedule.
- `POST /api/doctors/availability` — Add weekly UTC availability window (doctor only; rejects overlaps).
- `DELETE /api/doctors/availability/{id}` — Remove an availability window (owner doctor only).
- `GET /api/doctors/me/appointments` — Paginated appointments assigned to the authenticated doctor.
- `GET /api/doctors/me/patients` — Paginated patients assigned to the authenticated doctor.
- `GET /api/doctors/me/patients/{patient_id}` — Patient demographics and clinical history with the authenticated doctor.

## Appointments (`/api/appointments`)
- `POST /api/appointments` — Book a future UTC slot with a verified doctor (patient only, transactional).
- `GET /api/appointments` — Paginated appointments scoped to the authenticated user (`timeframe=upcoming|past`, `status`).
- `GET /api/appointments/{id}` — View appointment detail (participant or admin only).
- `PATCH /api/appointments/{id}/cancel` — Cancel an eligible pending/confirmed appointment (participant or admin).
- `PATCH /api/appointments/{id}/complete` — Mark an appointment completed (assigned doctor only).

## Consultations (`/api/appointments/{id}/...` & `/api/consultations/...`)
- `POST /api/appointments/{id}/notes` — Add clinical consultation note (assigned doctor only).
- `GET /api/appointments/{id}/notes` — Paginated notes for an appointment (participant patient/doctor only).
- `POST /api/appointments/{id}/prescriptions` — Issue prescription with medication items (assigned doctor only).
- `GET /api/appointments/{id}/prescriptions` — Paginated prescriptions for an appointment (participant patient/doctor only).
- `GET /api/consultations/notes` — Paginated notes for the authenticated patient or doctor.
- `GET /api/consultations/prescriptions` — Paginated prescriptions for the authenticated patient or doctor.

## Admin (`/api/admin`)
- `GET /api/admin/dashboard` — Aggregate counts, pending doctor verification queue, and recent appointments.
- `GET /api/admin/users` — Paginated user list (`role`, `is_active`, `verification_status`, `search`).
- `PATCH /api/admin/doctors/{id}/verification` — Approve or reject a doctor (`approved` | `rejected`).
- `PATCH /api/admin/users/{id}/status` — Activate or deactivate a user account.
- `GET /api/admin/appointments` — Paginated platform-wide appointment listing.
