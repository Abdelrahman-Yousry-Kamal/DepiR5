from datetime import UTC, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class AppointmentCreate(BaseModel):
    doctor_id: UUID
    scheduled_at: datetime
    duration: int = Field(default=30, ge=15, le=120)
    reason: str | None = Field(default=None, max_length=1000)

    @field_validator("scheduled_at")
    @classmethod
    def ensure_utc_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)

    @field_validator("reason")
    @classmethod
    def strip_reason(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class AppointmentPersonSummary(BaseModel):
    id: UUID
    user_id: UUID
    full_name: str
    email: EmailStr


class AppointmentDoctorSummary(BaseModel):
    id: UUID
    user_id: UUID
    full_name: str
    email: EmailStr
    specialty: str


class AppointmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: UUID
    doctor_id: UUID
    scheduled_at: datetime
    duration: int
    status: str
    reason: str | None
    created_at: datetime
    patient: AppointmentPersonSummary
    doctor: AppointmentDoctorSummary
