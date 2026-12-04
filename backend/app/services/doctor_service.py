from datetime import UTC, date, datetime, time, timedelta
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models import (
    Appointment,
    AppointmentStatus,
    Availability,
    ConsultationNote,
    Doctor,
    Patient,
    Prescription,
    User,
    VerificationStatus,
)
from app.schemas.appointment import (
    AppointmentDoctorSummary,
    AppointmentOut,
    AppointmentPersonSummary,
)
from app.schemas.common import PaginatedResponse
from app.schemas.consultation import ConsultationNoteOut, PrescriptionItemOut, PrescriptionOut
from app.schemas.doctor import (
    AvailabilityCreate,
    AvailabilityOut,
    DoctorPatientSummaryOut,
    DoctorPublicOut,
    DoctorSlotOut,
)


def _to_doctor_public(doctor: Doctor) -> DoctorPublicOut:
    slots = sorted(
        doctor.availability_slots,
        key=lambda s: (s.day_of_week, s.start_time),
    )
    return DoctorPublicOut(
        id=doctor.id,
        user_id=doctor.user_id,
        full_name=doctor.user.full_name,
        email=doctor.user.email,
        specialty=doctor.specialty,
        bio=doctor.bio,
        license_number=doctor.license_number,
        verification_status=doctor.verification_status,
        phone=doctor.phone,
        availability_slots=[AvailabilityOut.model_validate(s) for s in slots],
    )


def list_doctors(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    specialty: str | None = None,
    verified_only: bool = True,
) -> PaginatedResponse[DoctorPublicOut]:
    """List doctors with search, specialty filter, and pagination."""
    base_stmt = (
        select(Doctor)
        .join(User, Doctor.user_id == User.id)
        .where(User.is_active.is_(True))
    )

    if verified_only:
        base_stmt = base_stmt.where(Doctor.verification_status == VerificationStatus.APPROVED.value)

    if specialty:
        base_stmt = base_stmt.where(func.lower(Doctor.specialty) == specialty.strip().lower())

    if search:
        pattern = f"%{search.strip()}%"
        base_stmt = base_stmt.where(
            or_(
                User.full_name.ilike(pattern),
                Doctor.specialty.ilike(pattern),
                Doctor.bio.ilike(pattern),
            )
        )

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

    items_stmt = (
        base_stmt.options(joinedload(Doctor.user), selectinload(Doctor.availability_slots))
        .order_by(User.full_name.asc(), Doctor.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    doctors = db.scalars(items_stmt).unique().all()

    return PaginatedResponse.create(
        items=[_to_doctor_public(doc) for doc in doctors],
        total=total,
        page=page,
        page_size=page_size,
    )


def list_specialties(db: Session) -> list[str]:
    """Return distinct specialties of verified, active doctors."""
    stmt = (
        select(Doctor.specialty)
        .join(User, Doctor.user_id == User.id)
        .where(
            User.is_active.is_(True),
            Doctor.verification_status == VerificationStatus.APPROVED.value,
        )
        .distinct()
        .order_by(Doctor.specialty.asc())
    )
    return list(db.scalars(stmt).all())


def get_doctor(db: Session, doctor_id: UUID, include_unverified: bool = False) -> DoctorPublicOut:
    """Get a doctor profile by doctor ID."""
    stmt = (
        select(Doctor)
        .join(User, Doctor.user_id == User.id)
        .options(joinedload(Doctor.user), selectinload(Doctor.availability_slots))
        .where(Doctor.id == doctor_id)
    )
    doctor = db.scalar(stmt)
    if doctor is None:
        raise NotFoundError("Doctor not found.")

    if not include_unverified and (
        not doctor.user.is_active
        or doctor.verification_status != VerificationStatus.APPROVED.value
    ):
        raise NotFoundError("Doctor not found.")

    return _to_doctor_public(doctor)


def get_doctor_availability(
    db: Session, doctor_id: UUID, include_unverified: bool = False
) -> list[AvailabilityOut]:
    """Return weekly availability windows for a doctor."""
    doctor = get_doctor(db, doctor_id, include_unverified=include_unverified)
    return doctor.availability_slots


def get_doctor_available_slots(
    db: Session,
    doctor_id: UUID,
    target_date: date,
    duration_minutes: int = 30,
) -> list[DoctorSlotOut]:
    """Compute concrete UTC time slots for a doctor on a given date."""
    doctor = get_doctor(db, doctor_id, include_unverified=False)
    day_of_week = target_date.weekday()
    windows = [w for w in doctor.availability_slots if w.day_of_week == day_of_week]
    if not windows:
        return []

    day_start = datetime.combine(target_date, time.min, tzinfo=UTC)
    day_end = day_start + timedelta(days=1)

    existing_stmt = select(Appointment).where(
        Appointment.doctor_id == doctor_id,
        Appointment.status.in_(
            [AppointmentStatus.PENDING.value, AppointmentStatus.CONFIRMED.value]
        ),
        Appointment.scheduled_at >= day_start - timedelta(hours=3),
        Appointment.scheduled_at < day_end + timedelta(hours=3),
    )
    existing = db.scalars(existing_stmt).all()
    booked_ranges = [
        (appt.scheduled_at, appt.scheduled_at + timedelta(minutes=appt.duration))
        for appt in existing
    ]

    now_utc = datetime.now(UTC)
    step = timedelta(minutes=duration_minutes)
    slots: list[DoctorSlotOut] = []

    for window in windows:
        cursor = datetime.combine(target_date, window.start_time, tzinfo=UTC)
        window_end = datetime.combine(target_date, window.end_time, tzinfo=UTC)
        while cursor + step <= window_end:
            slot_end = cursor + step
            overlaps = any(
                b_start < slot_end and b_end > cursor for b_start, b_end in booked_ranges
            )
            is_future = cursor > now_utc
            slots.append(
                DoctorSlotOut(
                    start_time=cursor,
                    end_time=slot_end,
                    available=is_future and not overlaps,
                )
            )
            cursor += step

    return slots


def add_availability(db: Session, doctor: Doctor, payload: AvailabilityCreate) -> AvailabilityOut:
    """Create a weekly availability slot for the authenticated doctor."""
    existing_slots = db.scalars(
        select(Availability).where(
            Availability.doctor_id == doctor.id,
            Availability.day_of_week == payload.day_of_week,
        )
    ).all()

    for slot in existing_slots:
        if slot.start_time < payload.end_time and slot.end_time > payload.start_time:
            raise ConflictError(
                "This time range overlaps an existing availability window for the same day.",
                code="AVAILABILITY_OVERLAP",
            )

    new_slot = Availability(
        doctor_id=doctor.id,
        day_of_week=payload.day_of_week,
        start_time=payload.start_time,
        end_time=payload.end_time,
    )
    db.add(new_slot)
    db.commit()
    db.refresh(new_slot)
    return AvailabilityOut.model_validate(new_slot)


def delete_availability(db: Session, doctor: Doctor, availability_id: UUID) -> None:
    """Remove an availability slot belonging to the authenticated doctor."""
    slot = db.scalar(select(Availability).where(Availability.id == availability_id))
    if slot is None:
        raise NotFoundError("Availability slot not found.")
    if slot.doctor_id != doctor.id:
        raise ForbiddenError("You can only modify your own availability schedule.")
    db.delete(slot)
    db.commit()


def list_doctor_patients(
    db: Session,
    doctor: Doctor,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
) -> PaginatedResponse[DoctorPatientSummaryOut]:
    """List distinct patients who have appointments with the authenticated doctor."""
    base_stmt = (
        select(
            Patient.id.label("patient_id"),
            Patient.user_id.label("user_id"),
            User.full_name.label("full_name"),
            User.email.label("email"),
            Patient.date_of_birth.label("date_of_birth"),
            Patient.phone.label("phone"),
            Patient.address.label("address"),
            func.count(Appointment.id).label("total_appointments"),
            func.max(Appointment.scheduled_at).label("last_appointment_at"),
        )
        .join(User, Patient.user_id == User.id)
        .join(Appointment, Appointment.patient_id == Patient.id)
        .where(Appointment.doctor_id == doctor.id)
        .group_by(
            Patient.id,
            Patient.user_id,
            User.full_name,
            User.email,
            Patient.date_of_birth,
            Patient.phone,
            Patient.address,
        )
    )

    if search:
        pattern = f"%{search.strip()}%"
        base_stmt = base_stmt.where(
            or_(User.full_name.ilike(pattern), User.email.ilike(pattern))
        )

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    rows = db.execute(
        base_stmt.order_by(func.max(Appointment.scheduled_at).desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items = [
        DoctorPatientSummaryOut(
            patient_id=row.patient_id,
            user_id=row.user_id,
            full_name=row.full_name,
            email=row.email,
            date_of_birth=row.date_of_birth,
            phone=row.phone,
            address=row.address,
            total_appointments=row.total_appointments,
            last_appointment_at=row.last_appointment_at,
        )
        for row in rows
    ]
    return PaginatedResponse.create(items=items, total=total, page=page, page_size=page_size)


def get_doctor_patient_detail(db: Session, doctor: Doctor, patient_id: UUID) -> dict:
    """Return profile and clinical history with this doctor for an assigned patient."""
    patient = db.scalar(
        select(Patient).options(joinedload(Patient.user)).where(Patient.id == patient_id)
    )
    if patient is None:
        raise NotFoundError("Patient not found.")

    appointments = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
        )
        .where(Appointment.doctor_id == doctor.id, Appointment.patient_id == patient_id)
        .order_by(Appointment.scheduled_at.desc())
    ).all()

    if not appointments:
        raise ForbiddenError("You can only access patients assigned to your appointments.")

    appt_ids = [a.id for a in appointments]
    notes = db.scalars(
        select(ConsultationNote)
        .options(
            joinedload(ConsultationNote.appointment)
            .joinedload(Appointment.patient)
            .joinedload(Patient.user),
            joinedload(ConsultationNote.doctor).joinedload(Doctor.user),
        )
        .where(ConsultationNote.appointment_id.in_(appt_ids))
        .order_by(ConsultationNote.created_at.desc())
    ).all()

    prescriptions = db.scalars(
        select(Prescription)
        .options(
            joinedload(Prescription.appointment),
            joinedload(Prescription.doctor).joinedload(Doctor.user),
            joinedload(Prescription.patient).joinedload(Patient.user),
            selectinload(Prescription.items),
        )
        .where(Prescription.appointment_id.in_(appt_ids))
        .order_by(Prescription.created_at.desc())
    ).all()

    return {
        "patient_id": patient.id,
        "user_id": patient.user_id,
        "full_name": patient.user.full_name,
        "email": patient.user.email,
        "date_of_birth": patient.date_of_birth,
        "phone": patient.phone,
        "address": patient.address,
        "appointments": [
            AppointmentOut(
                id=a.id,
                patient_id=a.patient_id,
                doctor_id=a.doctor_id,
                scheduled_at=a.scheduled_at,
                duration=a.duration,
                status=a.status,
                reason=a.reason,
                created_at=a.created_at,
                patient=AppointmentPersonSummary(
                    id=a.patient.id,
                    user_id=a.patient.user_id,
                    full_name=a.patient.user.full_name,
                    email=a.patient.user.email,
                ),
                doctor=AppointmentDoctorSummary(
                    id=a.doctor.id,
                    user_id=a.doctor.user_id,
                    full_name=a.doctor.user.full_name,
                    email=a.doctor.user.email,
                    specialty=a.doctor.specialty,
                ),
            )
            for a in appointments
        ],
        "consultation_notes": [
            ConsultationNoteOut(
                id=n.id,
                appointment_id=n.appointment_id,
                doctor_id=n.doctor_id,
                doctor_name=n.doctor.user.full_name,
                patient_name=n.appointment.patient.user.full_name,
                scheduled_at=n.appointment.scheduled_at,
                notes=n.notes,
                created_at=n.created_at,
            )
            for n in notes
        ],
        "prescriptions": [
            PrescriptionOut(
                id=p.id,
                appointment_id=p.appointment_id,
                doctor_id=p.doctor_id,
                patient_id=p.patient_id,
                doctor_name=p.doctor.user.full_name,
                patient_name=p.patient.user.full_name,
                scheduled_at=p.appointment.scheduled_at,
                instructions=p.instructions,
                created_at=p.created_at,
                items=[PrescriptionItemOut.model_validate(i) for i in p.items],
            )
            for p in prescriptions
        ],
    }
