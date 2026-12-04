from collections.abc import Callable
from uuid import UUID

import jwt
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.dependencies.db import get_db
from app.models import Doctor, Patient, User, UserRole

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve and validate the authenticated user from a Bearer JWT."""
    if not token:
        raise UnauthorizedError("Authentication credentials were not provided.")

    try:
        payload = decode_access_token(token)
        subject = payload.get("sub")
        if not subject:
            raise UnauthorizedError("Invalid authentication token.")
        user_id = UUID(str(subject))
    except (jwt.PyJWTError, ValueError) as exc:
        raise UnauthorizedError("Invalid or expired authentication token.") from exc

    stmt = (
        select(User)
        .options(joinedload(User.patient_profile), joinedload(User.doctor_profile))
        .where(User.id == user_id)
    )
    user = db.scalar(stmt)
    if user is None:
        raise UnauthorizedError("User account no longer exists.")
    if not user.is_active:
        raise ForbiddenError("Account has been deactivated.")
    return user


def require_roles(*roles: UserRole) -> Callable[[User], User]:
    """Build a FastAPI dependency requiring one of the specified roles."""
    allowed = {role.value for role in roles}

    def dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed:
            raise ForbiddenError("You do not have permission to perform this action.")
        return current_user

    return dependency


def get_current_patient(current_user: User = Depends(require_roles(UserRole.PATIENT))) -> Patient:
    if current_user.patient_profile is None:
        raise ForbiddenError("Patient profile not found for this account.")
    return current_user.patient_profile


def get_current_doctor(current_user: User = Depends(require_roles(UserRole.DOCTOR))) -> Doctor:
    if current_user.doctor_profile is None:
        raise ForbiddenError("Doctor profile not found for this account.")
    return current_user.doctor_profile
