from datetime import date, datetime, time
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from app.schemas.appointment import AppointmentOut
from app.schemas.consultation import ConsultationNoteOut, PrescriptionOut


class AvailabilityCreate(BaseModel):
    day_of_week: int = Field(ge=0, le=6, description="0=Monday .. 6=Sunday")
    start_time: time
    end_time: time

    @model_validator(mode="after")
    def validate_time_range(self) -> "AvailabilityCreate":
        start = self.start_time.replace(tzinfo=None)
        end = self.end_time.replace(tzinfo=None)
        if end <= start:
            raise ValueError("end_time must be after start_time.")
        self.start_time = start
        self.end_time = end
        return self


class AvailabilityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    doctor_id: UUID
    day_of_week: int
    start_time: time
    end_time: time


class DoctorSlotOut(BaseModel):
    start_time: datetime
    end_time: datetime
    available: bool


class DoctorPublicOut(BaseModel):
    id: UUID
    user_id: UUID
    full_name: str
    email: EmailStr
    specialty: str
    bio: str | None
    license_number: str
    verification_status: str
    phone: str | None
    availability_slots: list[AvailabilityOut] = Field(default_factory=list)


class DoctorPatientSummaryOut(BaseModel):
    patient_id: UUID
    user_id: UUID
    full_name: str
    email: EmailStr
    date_of_birth: date | None
    phone: str | None
    address: str | None
    total_appointments: int
    last_appointment_at: datetime | None


class DoctorPatientDetailOut(BaseModel):
    patient_id: UUID
    user_id: UUID
    full_name: str
    email: EmailStr
    date_of_birth: date | None
    phone: str | None
    address: str | None
    appointments: list[AppointmentOut]
    consultation_notes: list[ConsultationNoteOut]
    prescriptions: list[PrescriptionOut]
