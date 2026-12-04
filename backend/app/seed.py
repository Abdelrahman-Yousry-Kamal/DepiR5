"""Idempotent development seed script for Carepoint.

Run from backend/:
    python -m app.seed
"""

from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (
    Appointment,
    AppointmentStatus,
    Availability,
    ConsultationNote,
    Doctor,
    Patient,
    Prescription,
    PrescriptionItem,
    User,
    UserRole,
    VerificationStatus,
)


def _next_weekday_at(weekday: int, hour: int, minute: int = 0) -> datetime:
    now = datetime.now(UTC)
    days_ahead = (weekday - now.weekday()) % 7
    if days_ahead == 0:
        days_ahead = 7
    target_date = (now + timedelta(days=days_ahead)).date()
    return datetime.combine(target_date, time(hour, minute), tzinfo=UTC)


def seed_database() -> None:
    with SessionLocal() as db:
        existing_admin = db.scalar(
            select(User).where(User.email == "admin@carepoint.health")
        )
        if existing_admin is not None:
            print("Seed data already present (admin@carepoint.health exists). Skipping.")
            return

        # 1. Administrator
        admin = User(
            email="admin@carepoint.health",
            password_hash=hash_password("AdminPass123!"),
            full_name="Hannah Sterling",
            role=UserRole.ADMIN.value,
            is_active=True,
        )
        db.add(admin)

        # 2. Approved Doctors
        doctors_spec = [
            {
                "email": "dr.chen@carepoint.health",
                "full_name": "Dr. Marcus Chen",
                "specialty": "Cardiology",
                "license": "MD-CA-48291",
                "phone": "+1-415-555-0141",
                "bio": (
                    "Board-certified cardiologist focusing on preventive cardiovascular care, "
                    "hypertension, and lipid management."
                ),
                "days": [0, 1, 2, 3, 4],
                "start": time(9, 0),
                "end": time(17, 0),
            },
            {
                "email": "dr.patel@carepoint.health",
                "full_name": "Dr. Priya Patel",
                "specialty": "General Practice",
                "license": "MD-NY-73910",
                "phone": "+1-212-555-0182",
                "bio": (
                    "Primary care physician managing chronic conditions, acute consultations, "
                    "and long-term wellness plans."
                ),
                "days": [0, 1, 2, 3, 4, 5],
                "start": time(8, 0),
                "end": time(16, 0),
            },
            {
                "email": "dr.okafor@carepoint.health",
                "full_name": "Dr. Amara Okafor",
                "specialty": "Dermatology",
                "license": "MD-TX-51904",
                "phone": "+1-512-555-0124",
                "bio": (
                    "Clinical dermatologist specializing in eczema, acne therapy, "
                    "and skin lesion evaluations."
                ),
                "days": [1, 2, 3, 4],
                "start": time(10, 0),
                "end": time(18, 0),
            },
            {
                "email": "dr.hassan@carepoint.health",
                "full_name": "Dr. Tariq Hassan",
                "specialty": "Pediatrics",
                "license": "MD-IL-62044",
                "phone": "+1-312-555-0165",
                "bio": (
                    "Pediatric specialist providing developmental checkups, "
                    "acute illness triage, and family guidance."
                ),
                "days": [0, 2, 4, 5],
                "start": time(9, 0),
                "end": time(15, 0),
            },
        ]

        doctor_entities: list[Doctor] = []
        for item in doctors_spec:
            doc_user = User(
                email=item["email"],
                password_hash=hash_password("DoctorPass123!"),
                full_name=item["full_name"],
                role=UserRole.DOCTOR.value,
                is_active=True,
            )
            db.add(doc_user)
            db.flush()

            doctor = Doctor(
                user_id=doc_user.id,
                specialty=item["specialty"],
                bio=item["bio"],
                license_number=item["license"],
                verification_status=VerificationStatus.APPROVED.value,
                phone=item["phone"],
            )
            db.add(doctor)
            db.flush()

            for day in item["days"]:
                db.add(
                    Availability(
                        doctor_id=doctor.id,
                        day_of_week=day,
                        start_time=item["start"],
                        end_time=item["end"],
                    )
                )
            doctor_entities.append(doctor)

        # 3. Pending Doctor (for admin verification workflow demo)
        pending_user = User(
            email="dr.pending@carepoint.health",
            password_hash=hash_password("DoctorPass123!"),
            full_name="Dr. Elena Rostova",
            role=UserRole.DOCTOR.value,
            is_active=True,
        )
        db.add(pending_user)
        db.flush()
        db.add(
            Doctor(
                user_id=pending_user.id,
                specialty="Endocrinology",
                bio=(
                    "Endocrinologist awaiting credential verification for thyroid "
                    "and metabolic consultations."
                ),
                license_number="MD-WA-99312",
                verification_status=VerificationStatus.PENDING.value,
                phone="+1-206-555-0198",
            )
        )

        # 4. Patients
        patients_spec = [
            {
                "email": "claire.bennett@carepoint.health",
                "full_name": "Claire Bennett",
                "dob": date(1991, 4, 18),
                "phone": "+1-415-555-0101",
                "address": "742 Evergreen Terrace, San Francisco, CA",
            },
            {
                "email": "david.kim@carepoint.health",
                "full_name": "David Kim",
                "dob": date(1985, 11, 2),
                "phone": "+1-212-555-0117",
                "address": "310 Mercer Street, New York, NY",
            },
            {
                "email": "nadia.mansour@carepoint.health",
                "full_name": "Nadia Mansour",
                "dob": date(1994, 7, 29),
                "phone": "+1-512-555-0139",
                "address": "1804 Congress Ave, Austin, TX",
            },
        ]

        patient_entities: list[Patient] = []
        for item in patients_spec:
            p_user = User(
                email=item["email"],
                password_hash=hash_password("PatientPass123!"),
                full_name=item["full_name"],
                role=UserRole.PATIENT.value,
                is_active=True,
            )
            db.add(p_user)
            db.flush()

            patient = Patient(
                user_id=p_user.id,
                date_of_birth=item["dob"],
                phone=item["phone"],
                address=item["address"],
            )
            db.add(patient)
            db.flush()
            patient_entities.append(patient)

        # 5. Historical Completed Appointments + Consultation Notes + Prescriptions
        past_time_1 = datetime.now(UTC) - timedelta(days=7)
        past_appt_1 = Appointment(
            patient_id=patient_entities[0].id,
            doctor_id=doctor_entities[0].id,
            scheduled_at=past_time_1.replace(minute=0, second=0, microsecond=0),
            duration=30,
            status=AppointmentStatus.COMPLETED.value,
            reason="Follow-up blood pressure review and medication check",
        )
        db.add(past_appt_1)
        db.flush()

        db.add(
            ConsultationNote(
                appointment_id=past_appt_1.id,
                doctor_id=doctor_entities[0].id,
                notes=(
                    "Patient reports stable home BP readings averaging 124/78 mmHg. "
                    "No dizziness or headaches. Continue current antihypertensive regimen "
                    "and re-evaluate basic metabolic panel in 8 weeks."
                ),
            )
        )

        rx_1 = Prescription(
            appointment_id=past_appt_1.id,
            doctor_id=doctor_entities[0].id,
            patient_id=patient_entities[0].id,
            instructions="Take with water each morning. Monitor blood pressure twice weekly.",
        )
        rx_1.items.append(
            PrescriptionItem(
                medication="Lisinopril",
                dosage="10 mg",
                frequency="Once daily",
                duration="90 days",
            )
        )
        db.add(rx_1)

        past_time_2 = datetime.now(UTC) - timedelta(days=3)
        past_appt_2 = Appointment(
            patient_id=patient_entities[1].id,
            doctor_id=doctor_entities[1].id,
            scheduled_at=past_time_2.replace(minute=30, second=0, microsecond=0),
            duration=30,
            status=AppointmentStatus.COMPLETED.value,
            reason="Seasonal allergies and persistent sinus congestion",
        )
        db.add(past_appt_2)
        db.flush()

        db.add(
            ConsultationNote(
                appointment_id=past_appt_2.id,
                doctor_id=doctor_entities[1].id,
                notes=(
                    "Mild allergic rhinitis without fever or shortness of breath. "
                    "Recommended daily intranasal corticosteroid and non-sedating antihistamine."
                ),
            )
        )

        rx_2 = Prescription(
            appointment_id=past_appt_2.id,
            doctor_id=doctor_entities[1].id,
            patient_id=patient_entities[1].id,
            instructions=(
                "Avoid allergens when possible; follow up if symptoms persist after 14 days."
            ),
        )
        rx_2.items.append(
            PrescriptionItem(
                medication="Cetirizine",
                dosage="10 mg",
                frequency="Once daily at bedtime",
                duration="14 days",
            )
        )
        rx_2.items.append(
            PrescriptionItem(
                medication="Fluticasone Propionate Nasal Spray",
                dosage="50 mcg/spray (2 sprays per nostril)",
                frequency="Once daily",
                duration="30 days",
            )
        )
        db.add(rx_2)

        # 6. Upcoming Confirmed & Cancelled Appointments
        upcoming_1 = Appointment(
            patient_id=patient_entities[0].id,
            doctor_id=doctor_entities[1].id,
            scheduled_at=_next_weekday_at(1, 10, 0),
            duration=30,
            status=AppointmentStatus.CONFIRMED.value,
            reason="Annual wellness checkup and lab work review",
        )
        upcoming_2 = Appointment(
            patient_id=patient_entities[2].id,
            doctor_id=doctor_entities[2].id,
            scheduled_at=_next_weekday_at(2, 11, 0),
            duration=30,
            status=AppointmentStatus.CONFIRMED.value,
            reason="Dry skin flare-up consultation",
        )
        cancelled_1 = Appointment(
            patient_id=patient_entities[1].id,
            doctor_id=doctor_entities[0].id,
            scheduled_at=_next_weekday_at(3, 14, 0),
            duration=30,
            status=AppointmentStatus.CANCELLED.value,
            reason="Routine cardiac screening (rescheduling requested)",
        )
        db.add_all([upcoming_1, upcoming_2, cancelled_1])

        db.commit()
        print("Carepoint seed data created successfully.")


if __name__ == "__main__":
    seed_database()
