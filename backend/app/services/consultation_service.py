from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models import (
    Appointment,
    AppointmentStatus,
    ConsultationNote,
    Doctor,
    Patient,
    Prescription,
    PrescriptionItem,
    User,
    UserRole,
)
from app.schemas.common import PaginatedResponse
from app.schemas.consultation import (
    ConsultationNoteCreate,
    ConsultationNoteOut,
    PrescriptionCreate,
    PrescriptionItemOut,
    PrescriptionOut,
)


def _get_appointment_with_participants(db: Session, appointment_id: UUID) -> Appointment:
    stmt = (
        select(Appointment)
        .options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
        )
        .where(Appointment.id == appointment_id)
    )
    appointment = db.scalar(stmt)
    if appointment is None:
        raise NotFoundError("Appointment not found.")
    return appointment


def _assert_clinical_read_access(current_user: User, appointment: Appointment) -> None:
    is_patient = (
        current_user.role == UserRole.PATIENT.value
        and current_user.patient_profile is not None
        and appointment.patient_id == current_user.patient_profile.id
    )
    is_doctor = (
        current_user.role == UserRole.DOCTOR.value
        and current_user.doctor_profile is not None
        and appointment.doctor_id == current_user.doctor_profile.id
    )
    if not (is_patient or is_doctor):
        raise ForbiddenError("You are not authorized to view these medical records.")


def _assert_assigned_doctor(current_user: User, appointment: Appointment) -> Doctor:
    if (
        current_user.role != UserRole.DOCTOR.value
        or current_user.doctor_profile is None
        or appointment.doctor_id != current_user.doctor_profile.id
    ):
        raise ForbiddenError("Only the assigned doctor can record clinical entries.")
    if appointment.status == AppointmentStatus.CANCELLED.value:
        raise ConflictError("Cannot add clinical records to a cancelled appointment.")
    return current_user.doctor_profile


def _serialize_note(note: ConsultationNote) -> ConsultationNoteOut:
    return ConsultationNoteOut(
        id=note.id,
        appointment_id=note.appointment_id,
        doctor_id=note.doctor_id,
        doctor_name=note.doctor.user.full_name,
        patient_name=note.appointment.patient.user.full_name,
        scheduled_at=note.appointment.scheduled_at,
        notes=note.notes,
        created_at=note.created_at,
    )


def _serialize_prescription(prescription: Prescription) -> PrescriptionOut:
    return PrescriptionOut(
        id=prescription.id,
        appointment_id=prescription.appointment_id,
        doctor_id=prescription.doctor_id,
        patient_id=prescription.patient_id,
        doctor_name=prescription.doctor.user.full_name,
        patient_name=prescription.patient.user.full_name,
        scheduled_at=prescription.appointment.scheduled_at,
        instructions=prescription.instructions,
        created_at=prescription.created_at,
        items=[PrescriptionItemOut.model_validate(item) for item in prescription.items],
    )


def create_consultation_note(
    db: Session,
    current_user: User,
    appointment_id: UUID,
    payload: ConsultationNoteCreate,
) -> ConsultationNoteOut:
    appointment = _get_appointment_with_participants(db, appointment_id)
    doctor = _assert_assigned_doctor(current_user, appointment)

    note = ConsultationNote(
        appointment_id=appointment.id,
        doctor_id=doctor.id,
        notes=payload.notes,
    )
    db.add(note)
    db.commit()

    hydrated = db.scalar(
        select(ConsultationNote)
        .options(
            joinedload(ConsultationNote.appointment)
            .joinedload(Appointment.patient)
            .joinedload(Patient.user),
            joinedload(ConsultationNote.doctor).joinedload(Doctor.user),
        )
        .where(ConsultationNote.id == note.id)
    )
    return _serialize_note(hydrated)  # type: ignore[arg-type]


def get_appointment_notes(
    db: Session,
    current_user: User,
    appointment_id: UUID,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[ConsultationNoteOut]:
    appointment = _get_appointment_with_participants(db, appointment_id)
    _assert_clinical_read_access(current_user, appointment)

    base_stmt = select(ConsultationNote).where(ConsultationNote.appointment_id == appointment.id)
    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

    rows = db.scalars(
        base_stmt.options(
            joinedload(ConsultationNote.appointment)
            .joinedload(Appointment.patient)
            .joinedload(Patient.user),
            joinedload(ConsultationNote.doctor).joinedload(Doctor.user),
        )
        .order_by(ConsultationNote.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[_serialize_note(n) for n in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def create_prescription(
    db: Session,
    current_user: User,
    appointment_id: UUID,
    payload: PrescriptionCreate,
) -> PrescriptionOut:
    appointment = _get_appointment_with_participants(db, appointment_id)
    doctor = _assert_assigned_doctor(current_user, appointment)

    prescription = Prescription(
        appointment_id=appointment.id,
        doctor_id=doctor.id,
        patient_id=appointment.patient_id,
        instructions=payload.instructions,
    )
    for item in payload.items:
        prescription.items.append(
            PrescriptionItem(
                medication=item.medication,
                dosage=item.dosage,
                frequency=item.frequency,
                duration=item.duration,
            )
        )

    db.add(prescription)
    db.commit()

    hydrated = db.scalar(
        select(Prescription)
        .options(
            joinedload(Prescription.appointment),
            joinedload(Prescription.doctor).joinedload(Doctor.user),
            joinedload(Prescription.patient).joinedload(Patient.user),
            selectinload(Prescription.items),
        )
        .where(Prescription.id == prescription.id)
    )
    return _serialize_prescription(hydrated)  # type: ignore[arg-type]


def get_appointment_prescriptions(
    db: Session,
    current_user: User,
    appointment_id: UUID,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[PrescriptionOut]:
    appointment = _get_appointment_with_participants(db, appointment_id)
    _assert_clinical_read_access(current_user, appointment)

    base_stmt = select(Prescription).where(Prescription.appointment_id == appointment.id)
    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

    rows = db.scalars(
        base_stmt.options(
            joinedload(Prescription.appointment),
            joinedload(Prescription.doctor).joinedload(Doctor.user),
            joinedload(Prescription.patient).joinedload(Patient.user),
            selectinload(Prescription.items),
        )
        .order_by(Prescription.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[_serialize_prescription(p) for p in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def list_user_notes(
    db: Session,
    current_user: User,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[ConsultationNoteOut]:
    """List consultation notes scoped strictly to the logged-in patient or doctor."""
    base_stmt = select(ConsultationNote).join(
        Appointment, ConsultationNote.appointment_id == Appointment.id
    )
    if current_user.role == UserRole.PATIENT.value and current_user.patient_profile is not None:
        base_stmt = base_stmt.where(Appointment.patient_id == current_user.patient_profile.id)
    elif current_user.role == UserRole.DOCTOR.value and current_user.doctor_profile is not None:
        base_stmt = base_stmt.where(ConsultationNote.doctor_id == current_user.doctor_profile.id)
    else:
        raise ForbiddenError("Only patients and doctors can access consultation notes.")

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    rows = db.scalars(
        base_stmt.options(
            joinedload(ConsultationNote.appointment)
            .joinedload(Appointment.patient)
            .joinedload(Patient.user),
            joinedload(ConsultationNote.doctor).joinedload(Doctor.user),
        )
        .order_by(ConsultationNote.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[_serialize_note(n) for n in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def list_user_prescriptions(
    db: Session,
    current_user: User,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedResponse[PrescriptionOut]:
    """List prescriptions scoped strictly to the logged-in patient or doctor."""
    base_stmt = select(Prescription)
    if current_user.role == UserRole.PATIENT.value and current_user.patient_profile is not None:
        base_stmt = base_stmt.where(Prescription.patient_id == current_user.patient_profile.id)
    elif current_user.role == UserRole.DOCTOR.value and current_user.doctor_profile is not None:
        base_stmt = base_stmt.where(Prescription.doctor_id == current_user.doctor_profile.id)
    else:
        raise ForbiddenError("Only patients and doctors can access prescriptions.")

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    rows = db.scalars(
        base_stmt.options(
            joinedload(Prescription.appointment),
            joinedload(Prescription.doctor).joinedload(Doctor.user),
            joinedload(Prescription.patient).joinedload(Patient.user),
            selectinload(Prescription.items),
        )
        .order_by(Prescription.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return PaginatedResponse.create(
        items=[_serialize_prescription(p) for p in rows],
        total=total,
        page=page,
        page_size=page_size,
    )
