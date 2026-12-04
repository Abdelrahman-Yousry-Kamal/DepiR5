from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ConsultationNoteCreate(BaseModel):
    notes: str = Field(min_length=1, max_length=5000)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Consultation notes cannot be empty.")
        return cleaned


class ConsultationNoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    appointment_id: UUID
    doctor_id: UUID
    doctor_name: str
    patient_name: str
    scheduled_at: datetime
    notes: str
    created_at: datetime


class PrescriptionItemCreate(BaseModel):
    medication: str = Field(min_length=1, max_length=200)
    dosage: str = Field(min_length=1, max_length=100)
    frequency: str = Field(min_length=1, max_length=100)
    duration: str = Field(min_length=1, max_length=100)

    @field_validator("medication", "dosage", "frequency", "duration")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned


class PrescriptionItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    prescription_id: UUID
    medication: str
    dosage: str
    frequency: str
    duration: str


class PrescriptionCreate(BaseModel):
    instructions: str | None = Field(default=None, max_length=2000)
    items: list[PrescriptionItemCreate] = Field(min_length=1)

    @field_validator("instructions")
    @classmethod
    def strip_instructions(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class PrescriptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    appointment_id: UUID
    doctor_id: UUID
    patient_id: UUID
    doctor_name: str
    patient_name: str
    scheduled_at: datetime
    instructions: str | None
    created_at: datetime
    items: list[PrescriptionItemOut]
