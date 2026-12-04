import os
from collections.abc import Generator

# Configure test database BEFORE importing app modules
TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://carepoint:carepoint_dev_password@localhost:5432/carepoint_test",
)
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["APP_ENV"] = "test"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.dependencies.db import get_db
from app.main import app
from app.models import Base

test_engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True, future=True)
TestingSessionLocal = sessionmaker(
    bind=test_engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)


@pytest.fixture(scope="session", autouse=True)
def setup_test_schema() -> Generator[None, None, None]:
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    # Clean all tables before each test for deterministic isolation
    with test_engine.begin() as conn:
        for table in reversed(Base.metadata.sorted_tables):
            conn.execute(table.delete())

    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def register_patient(
    client: TestClient,
    email: str = "patient@example.com",
    password: str = "Password123!",
    full_name: str = "Alice Patient",
) -> dict:
    resp = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": full_name,
            "role": "patient",
            "phone": "+1-555-0100",
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def register_doctor(
    client: TestClient,
    email: str = "doctor@example.com",
    password: str = "Password123!",
    full_name: str = "Dr. Bob Doctor",
    specialty: str = "Cardiology",
    license_number: str = "MD-10001",
) -> dict:
    resp = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": full_name,
            "role": "doctor",
            "specialty": specialty,
            "license_number": license_number,
            "bio": "Experienced clinician.",
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}
