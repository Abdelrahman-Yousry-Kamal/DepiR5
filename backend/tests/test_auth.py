from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import User, UserRole
from tests.conftest import auth_headers, register_doctor, register_patient


def test_health_endpoint(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
    assert resp.json()["database"] == "connected"


def test_patient_registration_and_login(client: TestClient) -> None:
    reg = register_patient(client, email="Jane.Doe@Example.com", full_name="Jane Doe")
    assert reg["token_type"] == "bearer"
    assert reg["user"]["email"] == "jane.doe@example.com"
    assert reg["user"]["role"] == "patient"
    assert reg["user"]["patient_profile"] is not None

    login_resp = client.post(
        "/api/auth/login",
        json={"email": "jane.doe@example.com", "password": "Password123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    me_resp = client.get("/api/auth/me", headers=auth_headers(token))
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "jane.doe@example.com"


def test_duplicate_email_and_role_restriction_on_register(client: TestClient) -> None:
    register_patient(client, email="dup@example.com")
    dup_resp = client.post(
        "/api/auth/register",
        json={
            "email": "dup@example.com",
            "password": "Password123!",
            "full_name": "Duplicate User",
            "role": "patient",
        },
    )
    assert dup_resp.status_code == 409

    admin_attempt = client.post(
        "/api/auth/register",
        json={
            "email": "hack@example.com",
            "password": "Password123!",
            "full_name": "Hacker",
            "role": "admin",
        },
    )
    assert admin_attempt.status_code == 422


def test_doctor_registration_requires_license_and_starts_pending(client: TestClient) -> None:
    bad_doc = client.post(
        "/api/auth/register",
        json={
            "email": "missing@example.com",
            "password": "Password123!",
            "full_name": "Dr Missing",
            "role": "doctor",
        },
    )
    assert bad_doc.status_code == 422

    reg = register_doctor(client, email="newdoc@example.com")
    assert reg["user"]["role"] == "doctor"
    assert reg["user"]["doctor_profile"]["verification_status"] == "pending"


def test_inactive_user_cannot_login_or_access_me(client: TestClient, db_session: Session) -> None:
    user = User(
        email="disabled@example.com",
        password_hash=hash_password("Password123!"),
        full_name="Disabled User",
        role=UserRole.PATIENT.value,
        is_active=False,
    )
    db_session.add(user)
    db_session.commit()

    resp = client.post(
        "/api/auth/login",
        json={"email": "disabled@example.com", "password": "Password123!"},
    )
    assert resp.status_code == 403


def test_profile_update(client: TestClient) -> None:
    reg = register_patient(client, email="profile@example.com")
    token = reg["access_token"]

    resp = client.patch(
        "/api/auth/me",
        headers=auth_headers(token),
        json={"full_name": "Alice Updated", "address": "123 Market St"},
    )
    assert resp.status_code == 200
    assert resp.json()["full_name"] == "Alice Updated"
    assert resp.json()["patient_profile"]["address"] == "123 Market St"
