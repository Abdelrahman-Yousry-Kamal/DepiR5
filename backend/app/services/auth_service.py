from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, ForbiddenError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models import Doctor, Patient, User, UserRole, VerificationStatus
from app.schemas.auth import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
)


def _load_user_with_profiles(db: Session, user_id) -> User:
    stmt = (
        select(User)
        .options(joinedload(User.patient_profile), joinedload(User.doctor_profile))
        .where(User.id == user_id)
    )
    return db.scalar(stmt)  # type: ignore[return-value]


def register_user(db: Session, payload: RegisterRequest) -> TokenResponse:
    """Register a new patient or pending doctor account."""
    existing_email = db.scalar(select(User).where(User.email == payload.email))
    if existing_email is not None:
        raise ConflictError("An account with this email already exists.", code="EMAIL_EXISTS")

    if payload.role == UserRole.DOCTOR.value and payload.license_number:
        existing_license = db.scalar(
            select(Doctor).where(Doctor.license_number == payload.license_number)
        )
        if existing_license is not None:
            raise ConflictError(
                "A doctor with this license number is already registered.",
                code="LICENSE_EXISTS",
            )

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        role=payload.role,
        is_active=True,
    )
    db.add(user)
    db.flush()

    if payload.role == UserRole.PATIENT.value:
        patient = Patient(
            user_id=user.id,
            date_of_birth=payload.date_of_birth,
            phone=payload.phone,
            address=payload.address,
        )
        db.add(patient)
    else:
        doctor = Doctor(
            user_id=user.id,
            specialty=payload.specialty or "",
            bio=payload.bio,
            license_number=payload.license_number or "",
            verification_status=VerificationStatus.PENDING.value,
            phone=payload.phone,
        )
        db.add(doctor)

    db.commit()
    hydrated = _load_user_with_profiles(db, user.id)
    token = create_access_token(subject=str(hydrated.id), role=hydrated.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(hydrated))


def authenticate_user(db: Session, payload: LoginRequest) -> TokenResponse:
    """Authenticate an existing user and issue a stateless JWT."""
    stmt = (
        select(User)
        .options(joinedload(User.patient_profile), joinedload(User.doctor_profile))
        .where(User.email == payload.email)
    )
    user = db.scalar(stmt)
    if user is None or not verify_password(payload.password, user.password_hash):
        raise UnauthorizedError("Invalid email or password.", code="INVALID_CREDENTIALS")

    if not user.is_active:
        raise ForbiddenError(
            "Your account is inactive. Please contact an administrator.",
            code="ACCOUNT_INACTIVE",
        )

    token = create_access_token(subject=str(user.id), role=user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


def update_user_profile(db: Session, current_user: User, payload: ProfileUpdateRequest) -> UserOut:
    """Update profile information for the currently authenticated user."""
    if payload.full_name is not None:
        current_user.full_name = payload.full_name

    if current_user.role == UserRole.PATIENT.value and current_user.patient_profile is not None:
        patient = current_user.patient_profile
        if payload.date_of_birth is not None:
            patient.date_of_birth = payload.date_of_birth
        if payload.phone is not None:
            patient.phone = payload.phone
        if payload.address is not None:
            patient.address = payload.address

    if current_user.role == UserRole.DOCTOR.value and current_user.doctor_profile is not None:
        doctor = current_user.doctor_profile
        if payload.phone is not None:
            doctor.phone = payload.phone
        if payload.specialty is not None:
            doctor.specialty = payload.specialty
        if payload.bio is not None:
            doctor.bio = payload.bio

    db.commit()
    hydrated = _load_user_with_profiles(db, current_user.id)
    return UserOut.model_validate(hydrated)
