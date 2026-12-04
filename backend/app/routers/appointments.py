from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.dependencies.auth import get_current_patient, get_current_user
from app.dependencies.db import get_db
from app.models import Patient, User
from app.schemas.appointment import AppointmentCreate, AppointmentOut
from app.schemas.common import PaginatedResponse
from app.services import appointment_service

router = APIRouter(prefix="/api/appointments", tags=["Appointments"])


@router.post("", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: AppointmentCreate,
    current_patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
) -> AppointmentOut:
    """Book an appointment with a verified doctor inside an atomic transaction."""
    return appointment_service.book_appointment(db=db, patient=current_patient, payload=payload)


@router.get("", response_model=PaginatedResponse[AppointmentOut])
def list_my_appointments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: str | None = Query(default=None, alias="status"),
    timeframe: str | None = Query(default=None, pattern="^(upcoming|past)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AppointmentOut]:
    """List appointments scoped to the currently authenticated user."""
    return appointment_service.list_appointments(
        db=db,
        current_user=current_user,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
        timeframe=timeframe,
    )


@router.get("/{appointment_id}", response_model=AppointmentOut)
def get_appointment(
    appointment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AppointmentOut:
    """Retrieve appointment details if authorized."""
    return appointment_service.get_appointment(
        db=db, current_user=current_user, appointment_id=appointment_id
    )


@router.patch("/{appointment_id}/cancel", response_model=AppointmentOut)
def cancel_appointment(
    appointment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AppointmentOut:
    """Cancel an eligible appointment."""
    return appointment_service.cancel_appointment(
        db=db, current_user=current_user, appointment_id=appointment_id
    )


@router.patch("/{appointment_id}/complete", response_model=AppointmentOut)
def complete_appointment(
    appointment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AppointmentOut:
    """Mark an appointment as completed (assigned doctor only)."""
    return appointment_service.complete_appointment(
        db=db, current_user=current_user, appointment_id=appointment_id
    )
