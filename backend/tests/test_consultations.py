from datetime import UTC, datetime, time, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Doctor, VerificationStatus
from tests.conftest import auth_headers, register_doctor, register_patient


def test_consultation_notes_prescriptions_and_access_control(
    client: TestClient, db_session: Session
) -> None:
    doc1 = register_doctor(
        client, email="doc1-rx@example.com", license_number="MD-RX-1"
    )
    doc2 = register_doctor(
        client, email="doc2-rx@example.com", license_number="MD-RX-2"
    )
    for d in (doc1, doc2):
        row = db_session.get(Doctor, d["user"]["doctor_profile"]["id"])
        assert row is not None
        row.verification_status = VerificationStatus.APPROVED.value
    db_session.commit()

    target_date = (datetime.now(UTC) + timedelta(days=4)).date()
    scheduled_at = datetime.combine(target_date, time(10, 0), tzinfo=UTC)

    client.post(
        "/api/doctors/availability",
        headers=auth_headers(doc1["access_token"]),
        json={
            "day_of_week": target_date.weekday(),
            "start_time": "09:00:00",
            "end_time": "12:00:00",
        },
    )

    p1 = register_patient(client, email="rx-p1@example.com")
    p2 = register_patient(client, email="rx-p2@example.com")

    appt_resp = client.post(
        "/api/appointments",
        headers=auth_headers(p1["access_token"]),
        json={
            "doctor_id": doc1["user"]["doctor_profile"]["id"],
            "scheduled_at": scheduled_at.isoformat(),
            "duration": 30,
        },
    )
    assert appt_resp.status_code == 201
    appt_id = appt_resp.json()["id"]

    # Other doctor cannot write notes or view assigned patient
    forbidden_note = client.post(
        f"/api/appointments/{appt_id}/notes",
        headers=auth_headers(doc2["access_token"]),
        json={"notes": "Unauthorized note"},
    )
    assert forbidden_note.status_code == 403

    forbidden_patient_view = client.get(
        f"/api/doctors/me/patients/{p1['user']['patient_profile']['id']}",
        headers=auth_headers(doc2["access_token"]),
    )
    assert forbidden_patient_view.status_code == 403

    # Assigned doctor writes consultation note & prescription
    note_resp = client.post(
        f"/api/appointments/{appt_id}/notes",
        headers=auth_headers(doc1["access_token"]),
        json={"notes": "Mild viral pharyngitis. Hydration advised."},
    )
    assert note_resp.status_code == 201
    assert "viral pharyngitis" in note_resp.json()["notes"]

    rx_resp = client.post(
        f"/api/appointments/{appt_id}/prescriptions",
        headers=auth_headers(doc1["access_token"]),
        json={
            "instructions": "Take after meals.",
            "items": [
                {
                    "medication": "Ibuprofen",
                    "dosage": "400 mg",
                    "frequency": "Every 8 hours as needed",
                    "duration": "5 days",
                }
            ],
        },
    )
    assert rx_resp.status_code == 201
    assert len(rx_resp.json()["items"]) == 1

    # Patient p1 can view notes & prescriptions; p2 cannot
    assert (
        client.get(
            f"/api/appointments/{appt_id}/notes",
            headers=auth_headers(p1["access_token"]),
        ).json()["total"]
        == 1
    )
    assert (
        client.get(
            f"/api/appointments/{appt_id}/prescriptions",
            headers=auth_headers(p1["access_token"]),
        ).json()["total"]
        == 1
    )
    assert (
        client.get(
            f"/api/appointments/{appt_id}/notes",
            headers=auth_headers(p2["access_token"]),
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/appointments/{appt_id}/prescriptions",
            headers=auth_headers(p2["access_token"]),
        ).status_code
        == 403
    )

    # Assigned doctor can view assigned patient details
    assigned_view = client.get(
        f"/api/doctors/me/patients/{p1['user']['patient_profile']['id']}",
        headers=auth_headers(doc1["access_token"]),
    )
    assert assigned_view.status_code == 200
    assert len(assigned_view.json()["prescriptions"]) == 1
