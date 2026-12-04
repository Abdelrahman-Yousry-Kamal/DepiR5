from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.dependencies.auth import require_roles
from app.dependencies.db import get_db
from app.models import User, UserRole
from app.schemas.admin import (
    AdminDashboardOut,
    AdminUserOut,
    DoctorVerificationUpdate,
    UserStatusUpdate,
)
from app.schemas.appointment import AppointmentOut
from app.schemas.common import PaginatedResponse
from app.services import admin_service

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.get("/dashboard", response_model=AdminDashboardOut)
def get_admin_dashboard(
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> AdminDashboardOut:
    """Return platform overview metrics and actionable queues."""
    return admin_service.get_dashboard(db)


@router.get("/users", response_model=PaginatedResponse[AdminUserOut])
def list_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    role: str | None = Query(default=None, pattern="^(patient|doctor|admin)$"),
    is_active: bool | None = Query(default=None),
    verification_status: str | None = Query(
        default=None, pattern="^(pending|approved|rejected)$"
    ),
    search: str | None = Query(default=None, max_length=120),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AdminUserOut]:
    """List all users with filtering and pagination."""
    return admin_service.list_users(
        db=db,
        page=page,
        page_size=page_size,
        role=role,
        is_active=is_active,
        verification_status=verification_status,
        search=search,
    )


@router.patch("/doctors/{doctor_id}/verification", response_model=AdminUserOut)
def update_doctor_verification(
    doctor_id: UUID,
    payload: DoctorVerificationUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> AdminUserOut:
    """Approve or reject a doctor registration."""
    return admin_service.update_doctor_verification(
        db=db,
        doctor_id=doctor_id,
        verification_status=payload.verification_status,
    )


@router.patch("/users/{user_id}/status", response_model=AdminUserOut)
def update_user_status(
    user_id: UUID,
    payload: UserStatusUpdate,
    admin_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> AdminUserOut:
    """Activate or deactivate a user account."""
    return admin_service.update_user_status(
        db=db,
        admin_user=admin_user,
        target_user_id=user_id,
        is_active=payload.is_active,
    )


@router.get("/appointments", response_model=PaginatedResponse[AppointmentOut])
def list_all_appointments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=120),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AppointmentOut]:
    """List all appointments across the platform."""
    return admin_service.list_all_appointments(
        db=db,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
        search=search,
    )
