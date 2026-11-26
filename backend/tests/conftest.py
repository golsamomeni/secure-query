import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db import SessionLocal
from app.main import app
from app.models import User


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:  # runs lifespan: creates tables + seeds
        yield c


@pytest.fixture(scope="session")
def tokens(client):
    out = {}
    for name in ["alice", "bob", "carol", "dave", "root"]:
        r = client.post("/auth/login", data={"username": name, "password": "password123"})
        assert r.status_code == 200
        out[name] = r.json()["access_token"]
    return out


@pytest.fixture()
def db():
    with SessionLocal() as s:
        yield s


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def get_user(db, name):
    return db.scalar(select(User).where(User.username == name))
