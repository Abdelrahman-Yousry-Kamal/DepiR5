from datetime import UTC, datetime, time, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Doctor, VerificationStatus
from tests.conftest import auth_headers, register_doctor, register_patient


def _setup_verified_doctor_with_slot(
    client: TestClient, db_session: Session
) -> tuple[dict, datetime]:
    doc = register_doctor(
        client,
        email="bookdoc@example.com",
        full_name="Dr. Bookable",
        license_number="MD-BOOK-1",
    )
    doc_id = doc["user"]["doctor_profile"]["id"]
    doc_row = db_session.get(Doctor, doc_id)
    assert doc_row is not None
    doc_row.verification_status = VerificationStatus.APPROVED.value
    db_session.commit()

    target_date = (datetime.now(UTC) + timedelta(days=5)).date()
    slot_resp = client.post(
        "/api/doctors/availability",
        headers=auth_headers(doc["access_token"]),
        json={
            "day_of_week": target_date.weekday(),
            "start_time": "09:00:00",
            "end_time": "12:00:00",
        },
    )
    assert slot_resp.status_code == 201
    scheduled_at = datetime.combine(target_date, time(10, 0), tzinfo=UTC)
    return doc, scheduled_at


def test_booking_conflict_past_and_unverified_validations(
    client: TestClient, db_session: Session
) -> None:
    doc, scheduled_at = _setup_verified_doctor_with_slot(client, db_session)
    doc_id = doc["user"]["doctor_profile"]["id"]

    p1 = register_patient(client, email="p1@example.com", full_name="Patient One")
    p2 = register_patient(client, email="p2@example.com", full_name="Patient Two")

    # 1. Reject appointment in the past
    past_dt = datetime.now(UTC) - timedelta(days=1)
    past_resp = client.post(
        "/api/appointments",
        headers=auth_headers(p1["access_token"]),
        json={"doctor_id": doc_id, "scheduled_at": past_dt.isoformat(), "duration": 30},
    )
    assert past_resp.status_code == 422

    # 2. Reject outside doctor availability (15:00 when window is 09:00-12:00)
    outside_dt = scheduled_at.replace(hour=15)
    outside_resp = client.post(
        "/api/appointments",
        headers=auth_headers(p1["access_token"]),
        json={"doctor_id": doc_id, "scheduled_at": outside_dt.isoformat(), "duration": 30},
    )
    assert outside_resp.status_code == 422

    # 3. Reject unverified doctor
    unverified = register_doctor(
        client, email="unver@example.com", license_number="MD-UNVER-1"
    )
    unver_id = unverified["user"]["doctor_profile"]["id"]
    client.post(
        "/api/doctors/availability",
        headers=auth_headers(unverified["access_token"]),
        json={
            "day_of_week": scheduled_at.weekday(),
            "start_time": "09:00:00",
            "end_time": "12:00:00",
        },
    )
    unver_resp = client.post(
        "/api/appointments",
        headers=auth_headers(p1["access_token"]),
        json={"doctor_id": unver_id, "scheduled_at": scheduled_at.isoformat(), "duration": 30},
    )
    assert unver_resp.status_code == 403

    # 4. Successful booking for p1
    book_resp = client.post(
        "/api/appointments",
        headers=auth_headers(p1["access_token"]),
        json={
            "doctor_id": doc_id,
            "scheduled_at": scheduled_at.isoformat(),
            "duration": 30,
            "reason": "Routine checkup",
        },
    )
    assert book_resp.status_code == 201
    appt_id = book_resp.json()["id"]
    assert book_resp.json()["status"] == "confirmed"

    # 5. Conflicting overlapping booking for p2 at same time or 15 min overlap must fail with 409
    conflict_exact = client.post(
        "/api/appointments",
        headers=auth_headers(p2["access_token"]),
        json={"doctor_id": doc_id, "scheduled_at": scheduled_at.isoformat(), "duration": 30},
    )
    assert conflict_exact.status_code == 409

    conflict_overlap = client.post(
        "/api/appointments",
        headers=auth_headers(p2["access_token"]),
        json={
            "doctor_id": doc_id,
            "scheduled_at": (scheduled_at + timedelta(minutes=15)).isoformat(),
            "duration": 30,
        },
    )
    assert conflict_overlap.status_code == 409

    # 6. Cross-patient privacy check: p2 cannot read p1's appointment
    forbidden_read = client.get(
        f"/api/appointments/{appt_id}", headers=auth_headers(p2["access_token"])
    )
    assert forbidden_read.status_code == 403


def test_cancellation_frees_slot_and_completion_flow(
    client: TestClient, db_session: Session
) -> None:
    doc, scheduled_at = _setup_verified_doctor_with_slot(client, db_session)
    doc_id = doc["user"]["doctor_profile"]["id"]
    p1 = register_patient(client, email="cancel1@example.com")
    p2 = register_patient(client, email="cancel2@example.com")

    book_resp = client.post(
        "/api/appointments",
        headers=auth_headers(p1["access_token"]),
        json={"doctor_id": doc_id, "scheduled_at": scheduled_at.isoformat(), "duration": 30},
    )
    assert book_resp.status_code == 201
    appt_id = book_resp.json()["id"]

    # Other patient cannot cancel p1's appointment
    other_cancel = client.patch(
        f"/api/appointments/{appt_id}/cancel",
        headers=auth_headers(p2["access_token"]),
    )
    assert other_cancel.status_code == 403

    # Patient cannot mark appointment as completed
    patient_complete = client.patch(
        f"/api/appointments/{appt_id}/complete",
        headers=auth_headers(p1["access_token"]),
    )
    assert patient_complete.status_code == 403

    # p1 cancels appointment
    cancel_resp = client.patch(
        f"/api/appointments/{appt_id}/cancel",
        headers=auth_headers(p1["access_token"]),
    )
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"

    # Re-cancelling must fail
    recancel = client.patch(
        f"/api/appointments/{appt_id}/cancel",
        headers=auth_headers(p1["access_token"]),
    )
    assert recancel.status_code == 409

    # Now p2 can book the freed slot!
    rebook = client.post(
        "/api/appointments",
        headers=auth_headers(p2["access_token"]),
        json={"doctor_id": doc_id, "scheduled_at": scheduled_at.isoformat(), "duration": 30},
    )
    assert rebook.status_code == 201
    appt2_id = rebook.json()["id"]

    # Assigned doctor marks appt2 as completed
    complete_resp = client.patch(
        f"/api/appointments/{appt2_id}/complete",
        headers=auth_headers(doc["access_token"]),
    )
    assert complete_resp.status_code == 200
    assert complete_resp.json()["status"] == "completed"

    # Cannot cancel a completed appointment
    cancel_completed = client.patch(
        f"/api/appointments/{appt2_id}/cancel",
        headers=auth_headers(p2["access_token"]),
    )
    assert cancel_completed.status_code == 409
