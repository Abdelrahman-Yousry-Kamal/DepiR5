from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr

from app.schemas.appointment import AppointmentOut


class AdminUserOut(BaseModel):
    id: UUID
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    patient_id: UUID | None = None
    doctor_id: UUID | None = None
    specialty: str | None = None
    license_number: str | None = None
    verification_status: str | None = None


class DoctorVerificationUpdate(BaseModel):
    verification_status: Literal["approved", "rejected"]


class UserStatusUpdate(BaseModel):
    is_active: bool


class AdminDashboardOut(BaseModel):
    total_users: int
    total_patients: int
    total_doctors: int
    pending_doctor_verifications: int
    approved_doctors: int
    total_appointments: int
    upcoming_appointments: int
    completed_appointments: int
    cancelled_appointments: int
    pending_verifications: list[AdminUserOut]
    recent_appointments: list[AppointmentOut]
