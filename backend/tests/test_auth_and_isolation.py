import time

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.main import app
from app.routers.sources import _safe_get_db
from app.services.auth import create_access_token, decode_access_token, hash_password, verify_password

test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
Base.metadata.create_all(bind=test_engine)


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def _register_user(client: TestClient, email: str, name: str) -> tuple[str, int]:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": name},
    )
    assert res.status_code == 201
    return res.json()["access_token"], res.json()["user"]["id"]


def test_password_hashing_and_verification():
    hashed = hash_password("StrongPass123!")
    assert hashed.startswith("scrypt$")
    assert verify_password("StrongPass123!", hashed) is True
    assert verify_password("WrongPass!", hashed) is False


def test_register_login_cookie_bearer_logout_and_me():
    app.dependency_overrides[_safe_get_db] = _override_get_db
    client = TestClient(app)

    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "alice@example.com", "password": "Password123!", "full_name": "Alice"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["email"] == "alice@example.com"
    assert reg.json()["expires_in"] > 0

    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert dup.status_code == 409

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "wrong"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert good_login.status_code == 200
    assert "webmind_session" in client.cookies

    # Cookie auth succeeds
    me_cookie = client.get("/api/v1/auth/me")
    assert me_cookie.status_code == 200
    assert me_cookie.json()["email"] == "alice@example.com"

    # Bearer auth succeeds even without cookies
    fresh = TestClient(app)
    me_bearer = fresh.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_bearer.status_code == 200
    assert me_bearer.json()["email"] == "alice@example.com"

    # Logout clears cookie so /me returns 401
    logout = client.post("/api/v1/auth/logout")
    assert logout.status_code == 204
    no_auth = client.get("/api/v1/auth/me")
    assert no_auth.status_code == 401

    # Invalid token returns 401
    bad_token = fresh.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.token.here"})
    assert bad_token.status_code == 401

    payload = decode_access_token(create_access_token(1, "alice@example.com"))
    assert payload["sub"] == "1"
    assert payload["exp"] > time.time()

    app.dependency_overrides.clear()


def test_unauthenticated_protected_routers_return_401():
    app.dependency_overrides[_safe_get_db] = _override_get_db
    client = TestClient(app)

    assert client.get("/api/v1/sources").status_code == 401
    assert client.get("/api/v1/collections").status_code == 401
    assert client.post("/api/v1/ai/summarize", json={"source_id": 1}).status_code == 401
    assert client.get("/api/v1/ingestion/1/status").status_code == 401
    assert client.post("/api/v1/rag/search", json={"query": "test"}).status_code == 401
    assert client.post("/api/v1/rag/ask", json={"question": "test"}).status_code == 401

    app.dependency_overrides.clear()


def test_cross_user_data_isolation():
    app.dependency_overrides[_safe_get_db] = _override_get_db
    client_a = TestClient(app)
    client_b = TestClient(app)

    token_a, _ = _register_user(client_a, "user_a@example.com", "User A")
    token_b, _ = _register_user(client_b, "user_b@example.com", "User B")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # User A creates a source and collection
    src_res = client_a.post(
        "/api/v1/sources",
        headers=headers_a,
        json={
            "title": "Alice Secret Doc",
            "url": "https://example.com/alice-secret",
            "content": "Private research content owned by Alice.",
            "source_type": "webpage",
        },
    )
    assert src_res.status_code == 201
    source_a_id = src_res.json()["id"]

    col_res = client_a.post(
        "/api/v1/collections",
        headers=headers_a,
        json={"name": "Alice Collection", "description": "Private"},
    )
    assert col_res.status_code == 201
    col_a_id = col_res.json()["id"]

    # User B cannot see, fetch, or delete User A's source
    assert client_b.get("/api/v1/sources", headers=headers_b).json() == []
    assert client_b.get(f"/api/v1/sources/{source_a_id}", headers=headers_b).status_code == 404
    assert client_b.delete(f"/api/v1/sources/{source_a_id}", headers=headers_b).status_code == 404

    # User B cannot see, fetch, update, or delete User A's collection
    assert client_b.get("/api/v1/collections", headers=headers_b).json() == []
    assert client_b.get(f"/api/v1/collections/{col_a_id}", headers=headers_b).status_code == 404
    assert (
        client_b.patch(
            f"/api/v1/collections/{col_a_id}", headers=headers_b, json={"name": "Hacked"}
        ).status_code
        == 404
    )
    assert client_b.delete(f"/api/v1/collections/{col_a_id}", headers=headers_b).status_code == 404

    # User B cannot add User A's source to User B's collection
    col_b = client_b.post(
        "/api/v1/collections", headers=headers_b, json={"name": "Bob Collection"}
    ).json()
    assert (
        client_b.post(
            f"/api/v1/collections/{col_b['id']}/sources/{source_a_id}", headers=headers_b
        ).status_code
        == 404
    )

    # RAG search scoped to User A's source_id returns empty for User B
    rag_res = client_b.post(
        "/api/v1/rag/search",
        headers=headers_b,
        json={"query": "secret", "source_ids": [source_a_id]},
    )
    assert rag_res.status_code == 200
    assert rag_res.json()["results"] == []

    app.dependency_overrides.clear()
