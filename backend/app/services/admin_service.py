from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, aliased, joinedload

from app.core.exceptions import CarepointError, NotFoundError
from app.models import (
    Appointment,
    AppointmentStatus,
    Doctor,
    Patient,
    User,
    UserRole,
    VerificationStatus,
)
from app.schemas.admin import AdminDashboardOut, AdminUserOut
from app.schemas.common import PaginatedResponse
from app.services.appointment_service import serialize_appointment


def _to_admin_user(user: User) -> AdminUserOut:
    return AdminUserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        patient_id=user.patient_profile.id if user.patient_profile else None,
        doctor_id=user.doctor_profile.id if user.doctor_profile else None,
        specialty=user.doctor_profile.specialty if user.doctor_profile else None,
        license_number=user.doctor_profile.license_number if user.doctor_profile else None,
        verification_status=(
            user.doctor_profile.verification_status if user.doctor_profile else None
        ),
    )


def list_users(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    role: str | None = None,
    is_active: bool | None = None,
    verification_status: str | None = None,
    search: str | None = None,
) -> PaginatedResponse[AdminUserOut]:
    """List platform users for administration."""
    base_stmt = select(User)
    if verification_status:
        base_stmt = base_stmt.join(Doctor, Doctor.user_id == User.id).where(
            Doctor.verification_status == verification_status
        )
    if role:
        base_stmt = base_stmt.where(User.role == role)
    if is_active is not None:
        base_stmt = base_stmt.where(User.is_active.is_(is_active))
    if search:
        pattern = f"%{search.strip()}%"
        base_stmt = base_stmt.where(
            or_(User.full_name.ilike(pattern), User.email.ilike(pattern))
        )

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    rows = db.scalars(
        base_stmt.options(joinedload(User.patient_profile), joinedload(User.doctor_profile))
        .order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[_to_admin_user(u) for u in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def update_doctor_verification(
    db: Session, doctor_id: UUID, verification_status: str
) -> AdminUserOut:
    """Approve or reject a doctor's registration."""
    doctor = db.scalar(
        select(Doctor)
        .options(joinedload(Doctor.user).joinedload(User.doctor_profile))
        .where(Doctor.id == doctor_id)
    )
    if doctor is None:
        raise NotFoundError("Doctor not found.")

    doctor.verification_status = verification_status
    db.commit()

    user = db.scalar(
        select(User)
        .options(joinedload(User.patient_profile), joinedload(User.doctor_profile))
        .where(User.id == doctor.user_id)
    )
    return _to_admin_user(user)  # type: ignore[arg-type]


def update_user_status(
    db: Session, admin_user: User, target_user_id: UUID, is_active: bool
) -> AdminUserOut:
    """Activate or deactivate a user account."""
    if admin_user.id == target_user_id and not is_active:
        raise CarepointError(
            "Administrators cannot deactivate their own active account.",
            code="SELF_DEACTIVATION_FORBIDDEN",
        )

    user = db.scalar(
        select(User)
        .options(joinedload(User.patient_profile), joinedload(User.doctor_profile))
        .where(User.id == target_user_id)
    )
    if user is None:
        raise NotFoundError("User not found.")

    user.is_active = is_active
    db.commit()
    db.refresh(user)
    return _to_admin_user(user)


def list_all_appointments(
    db: Session,
    page: int = 1,
    page_size: int = 20,
    status_filter: str | None = None,
    search: str | None = None,
):
    """List all appointments across the platform."""
    base_stmt = select(Appointment)
    if status_filter:
        base_stmt = base_stmt.where(Appointment.status == status_filter)
    if search:
        pattern = f"%{search.strip()}%"
        patient_user = aliased(User)
        doctor_user = aliased(User)
        base_stmt = (
            base_stmt.join(Patient, Appointment.patient_id == Patient.id)
            .join(patient_user, Patient.user_id == patient_user.id)
            .join(Doctor, Appointment.doctor_id == Doctor.id)
            .join(doctor_user, Doctor.user_id == doctor_user.id)
            .where(
                or_(
                    patient_user.full_name.ilike(pattern),
                    doctor_user.full_name.ilike(pattern),
                    Doctor.specialty.ilike(pattern),
                )
            )
        )

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    rows = db.scalars(
        base_stmt.options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
        )
        .order_by(Appointment.scheduled_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[serialize_appointment(item) for item in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def get_dashboard(db: Session) -> AdminDashboardOut:
    """Compute live aggregate platform metrics and actionable queues."""
    now_utc = datetime.now(UTC)

    total_users = db.scalar(select(func.count(User.id))) or 0
    total_patients = (
        db.scalar(select(func.count(User.id)).where(User.role == UserRole.PATIENT.value)) or 0
    )
    total_doctors = (
        db.scalar(select(func.count(User.id)).where(User.role == UserRole.DOCTOR.value)) or 0
    )
    pending_doctor_verifications = (
        db.scalar(
            select(func.count(Doctor.id)).where(
                Doctor.verification_status == VerificationStatus.PENDING.value
            )
        )
        or 0
    )
    approved_doctors = (
        db.scalar(
            select(func.count(Doctor.id)).where(
                Doctor.verification_status == VerificationStatus.APPROVED.value
            )
        )
        or 0
    )
    total_appointments = db.scalar(select(func.count(Appointment.id))) or 0
    upcoming_appointments = (
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.scheduled_at >= now_utc,
                Appointment.status.in_(
                    [AppointmentStatus.PENDING.value, AppointmentStatus.CONFIRMED.value]
                ),
            )
        )
        or 0
    )
    completed_appointments = (
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.status == AppointmentStatus.COMPLETED.value
            )
        )
        or 0
    )
    cancelled_appointments = (
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.status == AppointmentStatus.CANCELLED.value
            )
        )
        or 0
    )

    pending_doctor_users = db.scalars(
        select(User)
        .join(Doctor, Doctor.user_id == User.id)
        .options(joinedload(User.patient_profile), joinedload(User.doctor_profile))
        .where(Doctor.verification_status == VerificationStatus.PENDING.value)
        .order_by(User.created_at.asc())
        .limit(10)
    ).all()

    recent_appointments = db.scalars(
        select(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
        )
        .order_by(Appointment.created_at.desc())
        .limit(10)
    ).all()

    return AdminDashboardOut(
        total_users=total_users,
        total_patients=total_patients,
        total_doctors=total_doctors,
        pending_doctor_verifications=pending_doctor_verifications,
        approved_doctors=approved_doctors,
        total_appointments=total_appointments,
        upcoming_appointments=upcoming_appointments,
        completed_appointments=completed_appointments,
        cancelled_appointments=cancelled_appointments,
        pending_verifications=[_to_admin_user(u) for u in pending_doctor_users],
        recent_appointments=[serialize_appointment(a) for a in recent_appointments],
    )
