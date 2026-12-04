from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Doctor, VerificationStatus
from tests.conftest import auth_headers, register_doctor, register_patient


def test_doctor_availability_crud_and_overlap_guard(client: TestClient) -> None:
    doc = register_doctor(client, email="avail@example.com", license_number="MD-AV-1")
    token = doc["access_token"]
    doctor_id = doc["user"]["doctor_profile"]["id"]

    # Create a Monday 09:00-12:00 UTC window
    create_resp = client.post(
        "/api/doctors/availability",
        headers=auth_headers(token),
        json={"day_of_week": 0, "start_time": "09:00:00", "end_time": "12:00:00"},
    )
    assert create_resp.status_code == 201
    slot_id = create_resp.json()["id"]

    # Overlapping Monday 11:00-14:00 must fail
    overlap_resp = client.post(
        "/api/doctors/availability",
        headers=auth_headers(token),
        json={"day_of_week": 0, "start_time": "11:00:00", "end_time": "14:00:00"},
    )
    assert overlap_resp.status_code == 409

    # Invalid end_time <= start_time must fail
    invalid_resp = client.post(
        "/api/doctors/availability",
        headers=auth_headers(token),
        json={"day_of_week": 1, "start_time": "14:00:00", "end_time": "12:00:00"},
    )
    assert invalid_resp.status_code == 422

    # Patient cannot manage availability
    patient = register_patient(client, email="p-avail@example.com")
    forbidden_resp = client.post(
        "/api/doctors/availability",
        headers=auth_headers(patient["access_token"]),
        json={"day_of_week": 2, "start_time": "09:00:00", "end_time": "11:00:00"},
    )
    assert forbidden_resp.status_code == 403

    # Delete slot works for owner doctor
    del_resp = client.delete(
        f"/api/doctors/availability/{slot_id}",
        headers=auth_headers(token),
    )
    assert del_resp.status_code == 200

    # Doctor self availability list is now empty
    list_resp = client.get("/api/doctors/me/availability", headers=auth_headers(token))
    assert list_resp.status_code == 200
    assert list_resp.json() == []
    assert doctor_id


def test_only_verified_doctors_appear_in_public_directory(
    client: TestClient, db_session: Session
) -> None:
    pending = register_doctor(
        client,
        email="pendingdoc@example.com",
        full_name="Dr Pending",
        specialty="Neurology",
        license_number="MD-PEND-1",
    )
    approved = register_doctor(
        client,
        email="approveddoc@example.com",
        full_name="Dr Approved",
        specialty="Cardiology",
        license_number="MD-APPR-1",
    )

    approved_id = approved["user"]["doctor_profile"]["id"]
    doc_row = db_session.get(Doctor, approved_id)
    assert doc_row is not None
    doc_row.verification_status = VerificationStatus.APPROVED.value
    db_session.commit()

    list_resp = client.get("/api/doctors")
    assert list_resp.status_code == 200
    body = list_resp.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == approved_id

    pending_id = pending["user"]["doctor_profile"]["id"]
    detail_resp = client.get(f"/api/doctors/{pending_id}")
    assert detail_resp.status_code == 404


def test_doctor_date_slots_computation(client: TestClient, db_session: Session) -> None:
    doc = register_doctor(client, email="slots@example.com", license_number="MD-SLOT-1")
    doctor_id = doc["user"]["doctor_profile"]["id"]
    doc_row = db_session.get(Doctor, doctor_id)
    assert doc_row is not None
    doc_row.verification_status = VerificationStatus.APPROVED.value
    db_session.commit()

    # Future date 7 days from now
    target_dt = datetime.now(UTC) + timedelta(days=7)
    dow = target_dt.weekday()

    client.post(
        "/api/doctors/availability",
        headers=auth_headers(doc["access_token"]),
        json={"day_of_week": dow, "start_time": "10:00:00", "end_time": "11:00:00"},
    )

    slots_resp = client.get(
        f"/api/doctors/{doctor_id}/slots?date={target_dt.date().isoformat()}&duration=30"
    )
    assert slots_resp.status_code == 200
    slots = slots_resp.json()
    assert len(slots) == 2
    assert all(s["available"] is True for s in slots)
