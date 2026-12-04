from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=150)
    role: Literal["patient", "doctor"] = "patient"

    # Patient-specific fields
    date_of_birth: date | None = None
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=500)

    # Doctor-specific fields
    specialty: str | None = Field(default=None, max_length=120)
    license_number: str | None = Field(default=None, max_length=80)
    bio: str | None = Field(default=None, max_length=2000)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("full_name", "specialty", "license_number", "phone", "address", "bio")
    @classmethod
    def strip_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None

    @model_validator(mode="after")
    def validate_role_fields(self) -> "RegisterRequest":
        if self.role == "doctor":
            if not self.specialty:
                raise ValueError("Specialty is required when registering as a doctor.")
            if not self.license_number:
                raise ValueError("License number is required when registering as a doctor.")
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class PatientProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    date_of_birth: date | None
    phone: str | None
    address: str | None


class DoctorProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    specialty: str
    bio: str | None
    license_number: str
    verification_status: str
    phone: str | None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    patient_profile: PatientProfileOut | None = None
    doctor_profile: DoctorProfileOut | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    date_of_birth: date | None = None
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=500)
    specialty: str | None = Field(default=None, max_length=120)
    bio: str | None = Field(default=None, max_length=2000)

    @field_validator("full_name", "phone", "address", "specialty", "bio")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None
