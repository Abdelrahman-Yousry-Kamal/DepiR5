from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.dependencies.auth import get_current_doctor, get_current_user
from app.dependencies.db import get_db
from app.models import Doctor, User
from app.schemas.appointment import AppointmentOut
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.doctor import (
    AvailabilityCreate,
    AvailabilityOut,
    DoctorPatientDetailOut,
    DoctorPatientSummaryOut,
    DoctorPublicOut,
    DoctorSlotOut,
)
from app.services import appointment_service, doctor_service

router = APIRouter(prefix="/api/doctors", tags=["Doctors"])


@router.get("", response_model=PaginatedResponse[DoctorPublicOut])
def list_doctors(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    specialty: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
) -> PaginatedResponse[DoctorPublicOut]:
    """Browse verified, active doctors with optional search and specialty filter."""
    return doctor_service.list_doctors(
        db=db,
        page=page,
        page_size=page_size,
        search=search,
        specialty=specialty,
        verified_only=True,
    )


@router.get("/specialties", response_model=list[str])
def list_specialties(db: Session = Depends(get_db)) -> list[str]:
    """Return available medical specialties among verified doctors."""
    return doctor_service.list_specialties(db)


@router.get("/me/appointments", response_model=PaginatedResponse[AppointmentOut])
def get_my_doctor_appointments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: str | None = Query(default=None, alias="status"),
    timeframe: str | None = Query(default=None, pattern="^(upcoming|past)$"),
    patient_id: UUID | None = Query(default=None),
    current_doctor: Doctor = Depends(get_current_doctor),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[AppointmentOut]:
    """List appointments assigned to the currently authenticated doctor."""
    _ = current_doctor
    return appointment_service.list_appointments(
        db=db,
        current_user=current_user,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
        timeframe=timeframe,
        patient_id=patient_id,
    )


@router.get("/me/availability", response_model=list[AvailabilityOut])
def get_my_availability(
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
) -> list[AvailabilityOut]:
    """Retrieve the authenticated doctor's own weekly availability windows."""
    return doctor_service.get_doctor_availability(
        db=db, doctor_id=current_doctor.id, include_unverified=True
    )


@router.post("/availability", response_model=AvailabilityOut, status_code=status.HTTP_201_CREATED)
def create_availability(
    payload: AvailabilityCreate,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
) -> AvailabilityOut:
    """Add a weekly UTC availability slot for the authenticated doctor."""
    return doctor_service.add_availability(db=db, doctor=current_doctor, payload=payload)


@router.delete("/availability/{availability_id}", response_model=MessageResponse)
def delete_availability(
    availability_id: UUID,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete an availability window owned by the authenticated doctor."""
    doctor_service.delete_availability(
        db=db, doctor=current_doctor, availability_id=availability_id
    )
    return MessageResponse(detail="Availability window removed.")


@router.get("/me/patients", response_model=PaginatedResponse[DoctorPatientSummaryOut])
def list_assigned_patients(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
) -> PaginatedResponse[DoctorPatientSummaryOut]:
    """List patients assigned to the authenticated doctor via appointments."""
    return doctor_service.list_doctor_patients(
        db=db, doctor=current_doctor, page=page, page_size=page_size, search=search
    )


@router.get("/me/patients/{patient_id}", response_model=DoctorPatientDetailOut)
def get_assigned_patient_detail(
    patient_id: UUID,
    current_doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
) -> dict:
    """View details and history for a patient assigned to the authenticated doctor."""
    return doctor_service.get_doctor_patient_detail(
        db=db, doctor=current_doctor, patient_id=patient_id
    )


@router.get("/{doctor_id}", response_model=DoctorPublicOut)
def get_doctor_profile(
    doctor_id: UUID,
    db: Session = Depends(get_db),
) -> DoctorPublicOut:
    """View a verified doctor's public profile and weekly availability."""
    return doctor_service.get_doctor(db=db, doctor_id=doctor_id, include_unverified=False)


@router.get("/{doctor_id}/availability", response_model=list[AvailabilityOut])
def get_doctor_availability(
    doctor_id: UUID,
    db: Session = Depends(get_db),
) -> list[AvailabilityOut]:
    """Return weekly UTC availability slots for a verified doctor."""
    return doctor_service.get_doctor_availability(
        db=db, doctor_id=doctor_id, include_unverified=False
    )


@router.get("/{doctor_id}/slots", response_model=list[DoctorSlotOut])
def get_doctor_date_slots(
    doctor_id: UUID,
    target_date: date = Query(alias="date"),
    duration: int = Query(default=30, ge=15, le=120),
    db: Session = Depends(get_db),
) -> list[DoctorSlotOut]:
    """Return concrete UTC appointment slots for a given date excluding booked/past slots."""
    return doctor_service.get_doctor_available_slots(
        db=db, doctor_id=doctor_id, target_date=target_date, duration_minutes=duration
    )
