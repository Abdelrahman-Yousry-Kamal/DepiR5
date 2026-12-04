from datetime import UTC, datetime, time, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import (
    CarepointError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationDomainError,
)
from app.models import (
    Appointment,
    AppointmentStatus,
    Availability,
    Doctor,
    Patient,
    User,
    UserRole,
    VerificationStatus,
)
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentDoctorSummary,
    AppointmentOut,
    AppointmentPersonSummary,
)
from app.schemas.common import PaginatedResponse

ACTIVE_BOOKING_STATUSES = [AppointmentStatus.PENDING.value, AppointmentStatus.CONFIRMED.value]


def serialize_appointment(appointment: Appointment) -> AppointmentOut:
    return AppointmentOut(
        id=appointment.id,
        patient_id=appointment.patient_id,
        doctor_id=appointment.doctor_id,
        scheduled_at=appointment.scheduled_at,
        duration=appointment.duration,
        status=appointment.status,
        reason=appointment.reason,
        created_at=appointment.created_at,
        patient=AppointmentPersonSummary(
            id=appointment.patient.id,
            user_id=appointment.patient.user_id,
            full_name=appointment.patient.user.full_name,
            email=appointment.patient.user.email,
        ),
        doctor=AppointmentDoctorSummary(
            id=appointment.doctor.id,
            user_id=appointment.doctor.user_id,
            full_name=appointment.doctor.user.full_name,
            email=appointment.doctor.user.email,
            specialty=appointment.doctor.specialty,
        ),
    )


def _load_appointment(db: Session, appointment_id: UUID) -> Appointment:
    stmt = (
        select(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
        )
        .where(Appointment.id == appointment_id)
    )
    appointment = db.scalar(stmt)
    if appointment is None:
        raise NotFoundError("Appointment not found.")
    return appointment


def book_appointment(db: Session, patient: Patient, payload: AppointmentCreate) -> AppointmentOut:
    """Book an appointment inside a row-locked transaction with availability and conflict checks."""
    now_utc = datetime.now(UTC)
    scheduled_at = payload.scheduled_at.astimezone(UTC)

    if scheduled_at <= now_utc:
        raise ValidationDomainError(
            "Appointments cannot be scheduled in the past.",
            code="APPOINTMENT_IN_PAST",
        )

    end_at = scheduled_at + timedelta(minutes=payload.duration)
    # Ensure appointment fits within a single UTC calendar day so day_of_week matches availability
    if (end_at - timedelta(microseconds=1)).date() != scheduled_at.date():
        raise ValidationDomainError(
            "Appointments cannot span across UTC midnight.",
            code="APPOINTMENT_CROSSES_MIDNIGHT",
        )

    # Lock only the doctor row to serialize concurrent bookings without outer-join FOR UPDATE issues
    doctor_stmt = select(Doctor).where(Doctor.id == payload.doctor_id).with_for_update()
    doctor = db.scalar(doctor_stmt)
    if doctor is None:
        raise NotFoundError("Doctor not found.")

    doctor_user = db.get(User, doctor.user_id)
    if doctor_user is None or not doctor_user.is_active:
        raise ForbiddenError("Selected doctor account is currently inactive.")

    if doctor.verification_status != VerificationStatus.APPROVED.value:
        raise ForbiddenError(
            "Only verified doctors can accept bookings.",
            code="DOCTOR_NOT_VERIFIED",
        )

    # Validate doctor weekly availability window in UTC
    slot_start_time = scheduled_at.timetz().replace(tzinfo=None)
    slot_end_time = (
        time(23, 59, 59, 999999)
        if end_at.date() > scheduled_at.date()
        else end_at.timetz().replace(tzinfo=None)
    )
    availability_windows = db.scalars(
        select(Availability).where(
            Availability.doctor_id == doctor.id,
            Availability.day_of_week == scheduled_at.weekday(),
        )
    ).all()

    fits_availability = any(
        window.start_time <= slot_start_time and window.end_time >= slot_end_time
        for window in availability_windows
    )
    if not fits_availability:
        raise ValidationDomainError(
            "Selected time does not fall within the doctor's available schedule.",
            code="OUTSIDE_AVAILABILITY",
        )

    # Check overlapping appointments for this doctor
    window_start = scheduled_at - timedelta(hours=3)
    window_end = end_at + timedelta(hours=3)
    doctor_appts = db.scalars(
        select(Appointment).where(
            Appointment.doctor_id == doctor.id,
            Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
            Appointment.scheduled_at >= window_start,
            Appointment.scheduled_at <= window_end,
        )
    ).all()

    for existing in doctor_appts:
        existing_start = existing.scheduled_at.astimezone(UTC)
        existing_end = existing_start + timedelta(minutes=existing.duration)
        if existing_start < end_at and existing_end > scheduled_at:
            raise ConflictError(
                "This time slot conflicts with an existing appointment for the doctor.",
                code="APPOINTMENT_CONFLICT",
            )

    # Check overlapping appointments for this patient
    patient_appts = db.scalars(
        select(Appointment).where(
            Appointment.patient_id == patient.id,
            Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
            Appointment.scheduled_at >= window_start,
            Appointment.scheduled_at <= window_end,
        )
    ).all()

    for existing in patient_appts:
        existing_start = existing.scheduled_at.astimezone(UTC)
        existing_end = existing_start + timedelta(minutes=existing.duration)
        if existing_start < end_at and existing_end > scheduled_at:
            raise ConflictError(
                "You already have another appointment scheduled during this time.",
                code="PATIENT_APPOINTMENT_CONFLICT",
            )

    appointment = Appointment(
        patient_id=patient.id,
        doctor_id=doctor.id,
        scheduled_at=scheduled_at,
        duration=payload.duration,
        status=AppointmentStatus.CONFIRMED.value,
        reason=payload.reason,
    )
    db.add(appointment)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            "This appointment slot was just booked by another patient.",
            code="APPOINTMENT_CONFLICT",
        ) from exc

    hydrated = _load_appointment(db, appointment.id)
    return serialize_appointment(hydrated)


def list_appointments(
    db: Session,
    current_user: User,
    page: int = 1,
    page_size: int = 20,
    status_filter: str | None = None,
    timeframe: str | None = None,
    patient_id: UUID | None = None,
) -> PaginatedResponse[AppointmentOut]:
    """List appointments scoped strictly to the authenticated user's role."""
    base_stmt = select(Appointment)

    if current_user.role == UserRole.PATIENT.value:
        if current_user.patient_profile is None:
            raise ForbiddenError("Patient profile not found.")
        base_stmt = base_stmt.where(Appointment.patient_id == current_user.patient_profile.id)
    elif current_user.role == UserRole.DOCTOR.value:
        if current_user.doctor_profile is None:
            raise ForbiddenError("Doctor profile not found.")
        base_stmt = base_stmt.where(Appointment.doctor_id == current_user.doctor_profile.id)
        if patient_id is not None:
            base_stmt = base_stmt.where(Appointment.patient_id == patient_id)
    elif current_user.role == UserRole.ADMIN.value:
        if patient_id is not None:
            base_stmt = base_stmt.where(Appointment.patient_id == patient_id)
    else:
        raise ForbiddenError("Invalid role.")

    if status_filter:
        base_stmt = base_stmt.where(Appointment.status == status_filter)

    now_utc = datetime.now(UTC)
    if timeframe == "upcoming":
        base_stmt = base_stmt.where(
            Appointment.scheduled_at >= now_utc,
            Appointment.status.in_(ACTIVE_BOOKING_STATUSES),
        )
        order_clause = Appointment.scheduled_at.asc()
    elif timeframe == "past":
        base_stmt = base_stmt.where(
            (Appointment.scheduled_at < now_utc)
            | Appointment.status.in_(
                [AppointmentStatus.COMPLETED.value, AppointmentStatus.CANCELLED.value]
            )
        )
        order_clause = Appointment.scheduled_at.desc()
    else:
        order_clause = Appointment.scheduled_at.desc()

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

    items_stmt = (
        base_stmt.options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
        )
        .order_by(order_clause, Appointment.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = db.scalars(items_stmt).all()

    return PaginatedResponse.create(
        items=[serialize_appointment(item) for item in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def get_appointment(db: Session, current_user: User, appointment_id: UUID) -> AppointmentOut:
    """Retrieve a single appointment if the user is a participant or admin."""
    appointment = _load_appointment(db, appointment_id)
    _assert_appointment_read_access(current_user, appointment)
    return serialize_appointment(appointment)


def _assert_appointment_read_access(current_user: User, appointment: Appointment) -> None:
    if current_user.role == UserRole.ADMIN.value:
        return
    if (
        current_user.role == UserRole.PATIENT.value
        and current_user.patient_profile is not None
        and appointment.patient_id == current_user.patient_profile.id
    ):
        return
    if (
        current_user.role == UserRole.DOCTOR.value
        and current_user.doctor_profile is not None
        and appointment.doctor_id == current_user.doctor_profile.id
    ):
        return
    raise ForbiddenError("You are not authorized to access this appointment.")


def cancel_appointment(
    db: Session, current_user: User, appointment_id: UUID
) -> AppointmentOut:
    """Cancel an eligible appointment."""
    appointment = _load_appointment(db, appointment_id)
    _assert_appointment_read_access(current_user, appointment)

    if appointment.status not in ACTIVE_BOOKING_STATUSES:
        raise ConflictError(
            f"Cannot cancel an appointment with status '{appointment.status}'.",
            code="INVALID_APPOINTMENT_TRANSITION",
        )

    if (
        current_user.role == UserRole.PATIENT.value
        and appointment.scheduled_at.astimezone(UTC) <= datetime.now(UTC)
    ):
        raise CarepointError(
            "Past appointments are no longer eligible for patient cancellation.",
            code="APPOINTMENT_NOT_CANCELLABLE",
        )

    appointment.status = AppointmentStatus.CANCELLED.value
    db.commit()
    hydrated = _load_appointment(db, appointment.id)
    return serialize_appointment(hydrated)


def complete_appointment(
    db: Session, current_user: User, appointment_id: UUID
) -> AppointmentOut:
    """Mark an appointment as completed (assigned doctor only)."""
    appointment = _load_appointment(db, appointment_id)

    if (
        current_user.role != UserRole.DOCTOR.value
        or current_user.doctor_profile is None
        or appointment.doctor_id != current_user.doctor_profile.id
    ):
        raise ForbiddenError("Only the assigned doctor can complete this appointment.")

    if appointment.status not in ACTIVE_BOOKING_STATUSES:
        raise ConflictError(
            f"Cannot complete an appointment with status '{appointment.status}'.",
            code="INVALID_APPOINTMENT_TRANSITION",
        )

    appointment.status = AppointmentStatus.COMPLETED.value
    db.commit()
    hydrated = _load_appointment(db, appointment.id)
    return serialize_appointment(hydrated)
