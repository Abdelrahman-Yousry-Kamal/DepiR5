from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.dependencies.auth import get_current_user
from app.dependencies.db import get_db
from app.models import User
from app.schemas.common import PaginatedResponse
from app.schemas.consultation import (
    ConsultationNoteCreate,
    ConsultationNoteOut,
    PrescriptionCreate,
    PrescriptionOut,
)
from app.services import consultation_service

router = APIRouter(tags=["Consultations"])


@router.post(
    "/api/appointments/{appointment_id}/notes",
    response_model=ConsultationNoteOut,
    status_code=status.HTTP_201_CREATED,
)
def create_consultation_note(
    appointment_id: UUID,
    payload: ConsultationNoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConsultationNoteOut:
    """Create a consultation note for an assigned appointment (doctor only)."""
    return consultation_service.create_consultation_note(
        db=db, current_user=current_user, appointment_id=appointment_id, payload=payload
    )


@router.get(
    "/api/appointments/{appointment_id}/notes",
    response_model=PaginatedResponse[ConsultationNoteOut],
)
def list_appointment_notes(
    appointment_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ConsultationNoteOut]:
    """Retrieve consultation notes for an appointment (participant patient/doctor only)."""
    return consultation_service.get_appointment_notes(
        db=db,
        current_user=current_user,
        appointment_id=appointment_id,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/api/appointments/{appointment_id}/prescriptions",
    response_model=PrescriptionOut,
    status_code=status.HTTP_201_CREATED,
)
def create_prescription(
    appointment_id: UUID,
    payload: PrescriptionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PrescriptionOut:
    """Issue a prescription with medication items for an assigned appointment (doctor only)."""
    return consultation_service.create_prescription(
        db=db, current_user=current_user, appointment_id=appointment_id, payload=payload
    )


@router.get(
    "/api/appointments/{appointment_id}/prescriptions",
    response_model=PaginatedResponse[PrescriptionOut],
)
def list_appointment_prescriptions(
    appointment_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[PrescriptionOut]:
    """Retrieve prescriptions for an appointment (participant patient/doctor only)."""
    return consultation_service.get_appointment_prescriptions(
        db=db,
        current_user=current_user,
        appointment_id=appointment_id,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/api/consultations/notes",
    response_model=PaginatedResponse[ConsultationNoteOut],
)
def list_my_consultation_notes(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[ConsultationNoteOut]:
    """List consultation notes belonging to the authenticated patient or doctor."""
    return consultation_service.list_user_notes(
        db=db, current_user=current_user, page=page, page_size=page_size
    )


@router.get(
    "/api/consultations/prescriptions",
    response_model=PaginatedResponse[PrescriptionOut],
)
def list_my_prescriptions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[PrescriptionOut]:
    """List prescriptions belonging to the authenticated patient or doctor."""
    return consultation_service.list_user_prescriptions(
        db=db, current_user=current_user, page=page, page_size=page_size
    )
