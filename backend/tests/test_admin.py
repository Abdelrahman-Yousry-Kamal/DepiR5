from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import User, UserRole
from tests.conftest import auth_headers, register_doctor, register_patient


def _create_admin_token(client: TestClient, db_session: Session) -> tuple[str, str]:
    admin = User(
        email="admin-test@example.com",
        password_hash=hash_password("AdminPass123!"),
        full_name="Test Admin",
        role=UserRole.ADMIN.value,
        is_active=True,
    )
    db_session.add(admin)
    db_session.commit()

    login = client.post(
        "/api/auth/login",
        json={"email": "admin-test@example.com", "password": "AdminPass123!"},
    )
    assert login.status_code == 200
    return login.json()["access_token"], str(admin.id)


def test_admin_user_verification_status_and_dashboard(
    client: TestClient, db_session: Session
) -> None:
    admin_token, admin_id = _create_admin_token(client, db_session)
    patient = register_patient(client, email="p-adm@example.com")
    doc = register_doctor(client, email="d-adm@example.com", license_number="MD-ADM-1")
    doctor_id = doc["user"]["doctor_profile"]["id"]
    patient_user_id = patient["user"]["id"]

    # Non-admin rejected from admin endpoints
    assert (
        client.get(
            "/api/admin/dashboard", headers=auth_headers(patient["access_token"])
        ).status_code
        == 403
    )

    # Admin dashboard shows pending verification
    dash = client.get("/api/admin/dashboard", headers=auth_headers(admin_token))
    assert dash.status_code == 200
    assert dash.json()["pending_doctor_verifications"] == 1

    # Approve doctor
    verify_resp = client.patch(
        f"/api/admin/doctors/{doctor_id}/verification",
        headers=auth_headers(admin_token),
        json={"verification_status": "approved"},
    )
    assert verify_resp.status_code == 200
    assert verify_resp.json()["verification_status"] == "approved"

    # Deactivate patient user
    status_resp = client.patch(
        f"/api/admin/users/{patient_user_id}/status",
        headers=auth_headers(admin_token),
        json={"is_active": False},
    )
    assert status_resp.status_code == 200
    assert status_resp.json()["is_active"] is False

    # Prevent admin self-deactivation
    self_deact = client.patch(
        f"/api/admin/users/{admin_id}/status",
        headers=auth_headers(admin_token),
        json={"is_active": False},
    )
    assert self_deact.status_code == 400

    # List all appointments & users paginated
    users_resp = client.get(
        "/api/admin/users?page=1&page_size=10", headers=auth_headers(admin_token)
    )
    assert users_resp.status_code == 200
    assert users_resp.json()["total"] == 3

    appts_resp = client.get("/api/admin/appointments", headers=auth_headers(admin_token))
    assert appts_resp.status_code == 200
    assert appts_resp.json()["total"] == 0
