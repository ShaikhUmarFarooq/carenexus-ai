from datetime import timedelta
from pathlib import Path
from typing import Annotated

import pytest
from alembic import command
from alembic.config import Config
from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

from app import create_admin
from app.database import get_db
from app.main import create_app
from app.models import Role, Session, User, utcnow
from app.security import digest, require

pytestmark = pytest.mark.integration
AUTH = "/api/v1/auth"
LOGIN = {"email": "Example@example.test", "password": "synthetic marker password"}
DATA = {**LOGIN, "name": " Example "}
COOKIE = "__Host-carenexus_session"


@pytest.fixture
def api(postgres):
    app = create_app(postgres)

    @app.get("/restricted")
    def restricted(user: Annotated[User, Depends(require(Role.admin))]):
        return user.role

    with TestClient(app, base_url="https://testserver") as client:
        with app.state.sync_engine.connect() as connection, connection.begin() as outer:
            config = Config(Path(__file__).parents[1] / "alembic.ini")
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
            if connection.scalar(select(User.id).limit(1)) is not None:
                pytest.fail("Authentication tests require an empty disposable database")

            def database():
                with DBSession(connection, join_transaction_mode="create_savepoint") as session:
                    yield session

            app.dependency_overrides[get_db] = database
            client.headers.update(csrf(client))
            yield client, connection
            outer.rollback()


def csrf(client):
    return {"X-CSRF-Token": client.get(AUTH + "/csrf").json()["csrf_token"]}


@pytest.mark.parametrize("role", ["patient", "doctor"])
def test_account_lifecycle(api, role):
    client, conn = api
    assert client.get(AUTH + "/me").status_code == 401
    created = client.post(AUTH + "/register/" + role, json=DATA)
    assert created.status_code == 201
    account = created.json()
    assert account == {
        "id": account["id"],
        "name": "Example",
        "email": "example@example.test",
        "role": role,
        "verified": False,
    }
    assert conn.scalar(select(User.password_hash)).startswith("$argon2id$")
    assert (
        client.post(AUTH + "/register/doctor", json={**DATA, "email": account["email"]}).status_code
        == 409
    )
    for invalid in ({"email": "missing@example.test"}, {"password": "wrong synthetic password"}):
        assert client.post(AUTH + "/login", json={**LOGIN, **invalid}).status_code == 401
    result = client.post(AUTH + "/login", json=LOGIN)
    assert result.json() == account
    for flag in ("HttpOnly", "Secure", "SameSite=strict", "Path=/"):
        assert flag in result.headers["set-cookie"]
    token = client.cookies[COOKIE]
    assert conn.scalar(select(Session.token_hash)) == digest(token)
    me = client.get(AUTH + "/me?role=admin")
    assert me.json() == account and me.headers["cache-control"] == "no-store"
    assert client.get("/restricted").status_code == 403
    assert client.post(AUTH + "/logout").status_code == 403
    client.headers.update(csrf(client))
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 200
    new_token = client.cookies[COOKIE]
    assert token != new_token
    assert client.post(AUTH + "/logout").status_code == 403
    assert client.post(AUTH + "/logout", headers=csrf(client)).status_code == 204
    assert COOKIE not in client.cookies
    for old in (token, new_token):
        assert client.get(AUTH + "/me", headers={"Cookie": f"{COOKIE}={old}"}).status_code == 401
    assert conn.scalar(select(Session.id)) is None


def test_invalid_requests(api):
    client, conn = api
    url = AUTH + "/register/doctor"
    for changes in (
        {"role": "admin"},
        {"verified": True},
        {"active": True},
        {"password": "short"},
        {"name": " "},
        {"email": "a..b@example.test"},
        {"email": "bad"},
    ):
        response = client.post(url, json={**DATA, **changes})
        assert response.status_code == 422
        assert LOGIN["password"] not in response.text
    assert client.post(AUTH + "/register/admin", json=DATA).status_code == 404
    del client.headers["x-csrf-token"]
    for path, data in [(url, DATA), (AUTH + "/register/patient", DATA), (AUTH + "/login", LOGIN)]:
        assert client.post(path, json=data).status_code == 403
        assert client.post(path, json=data, headers={"X-CSRF-Token": "wrong"}).status_code == 403
    assert conn.scalar(select(User.id)) is None


def test_server_state(api):
    client, conn = api
    assert client.post(AUTH + "/register/patient", json=DATA).status_code == 201
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 200
    client.headers.update(csrf(client))
    conn.execute(User.__table__.update().values(active=False))
    assert client.get(AUTH + "/me").status_code == 401
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 401
    conn.execute(User.__table__.update().values(active=True))
    assert client.get(AUTH + "/me").status_code == 401
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 200
    conn.execute(User.__table__.update().values(role=Role.admin))
    assert client.get("/restricted").status_code == 401
    conn.execute(User.__table__.update().values(role=Role.patient))
    assert client.post(AUTH + "/login", json=LOGIN, headers=csrf(client)).status_code == 200
    conn.execute(
        Session.__table__.update().values(
            created_at=utcnow() - timedelta(days=1), expires_at=utcnow() - timedelta(seconds=1)
        )
    )
    assert client.get(AUTH + "/me").status_code == 401


def test_admin_command(api, monkeypatch):
    client, conn = api
    monkeypatch.setattr(create_admin.sys, "argv", ["create_admin"])
    monkeypatch.setattr(create_admin.sys.stdin, "isatty", lambda: True)
    monkeypatch.setattr(create_admin, "getpass", lambda prompt: LOGIN["password"])
    monkeypatch.setattr(create_admin, "Settings", lambda: client.app.state.settings)
    monkeypatch.setattr(create_admin, "create_engine", lambda *a, **kw: conn)
    addresses = iter([LOGIN["email"], "Example", LOGIN["email"], "Example"])
    monkeypatch.setattr("builtins.input", lambda prompt: next(addresses))
    create_admin.main()
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 200
    assert client.get("/restricted").json() == "admin"
    with pytest.raises(SystemExit, match="already registered"):
        create_admin.main()


def test_populated_downgrade_refused(api):
    from sqlalchemy.exc import DBAPIError

    client, conn = api
    assert client.post(AUTH + "/register/patient", json=DATA).status_code == 201
    config = Config(Path(__file__).parents[1] / "alembic.ini")
    config.attributes["connection"] = conn
    with pytest.raises(DBAPIError, match="Account data exists"), conn.begin_nested():
        command.downgrade(config, "0001_application_schema")
    assert conn.scalar(select(User.email)) == "example@example.test"


PORTAL = "/api/v1/portal/"
PRACTICE = {
    "name": "Example Doctor",
    "location": "Pune",
    "clinic": "Demo",
    "registration": "TEST-42",
    "qualifications": "Demo MBBS",
    "specialty": "Medicine",
    "fee": 500,
    "revision": 1,
}


def test_review_and_access(api):
    from app.accounts import Registration, create_account
    from app.models import Audit

    client, conn = api
    for path in ["doctor", "patient", "admin"]:
        assert client.get(PORTAL + path).status_code == 401

    def login(role):
        client.cookies.clear()
        client.headers.update(csrf(client))
        response = client.post(AUTH + "/login", json={**LOGIN, "email": role + "@example.test"})
        assert response.status_code == 200
        client.headers.update(csrf(client))
        return response.json()["id"]

    def post(path, data, expected=204):
        assert client.post(PORTAL + path, json=data).status_code == expected

    with DBSession(conn, join_transaction_mode="create_savepoint") as db:
        for role in Role:
            create_account(db, Registration(**{**DATA, "email": role + "@example.test"}), role)
    patient = login("patient")
    for path in ["doctor", "admin"]:
        assert client.get(PORTAL + path).status_code == 403
    post("doctor", PRACTICE, 403)
    personal = {"name": "Edited", "location": "Demo", "revision": 1}
    post("patient", {**personal, "verified": True}, 422)
    post("patient", personal)
    assert client.get(PORTAL + "patient").json()["name"] == "Edited"
    post("privacy", {})
    doctor = login("doctor")
    assert client.get(PORTAL + "patient").status_code == 403
    assert client.get(PORTAL + "admin").status_code == 403
    slot = {
        "starts_at": (utcnow() + timedelta(days=1))
        .replace(minute=0, second=0, microsecond=0)
        .isoformat()
    }
    post("availability", slot, 403)
    post("doctor", {**PRACTICE, "verified": True}, 422)
    post("doctor", PRACTICE)
    vote = {"subject": doctor, "revision": 2, "action": "approved", "reason": "profile_complete"}
    post("decision", vote, 403)
    old = client.cookies[COOKIE]
    admin = login("admin")
    report = client.get(PORTAL + "admin").json()
    assert report["totals"]["pending"] == 1
    assert report["doctors"][0]["clinic"] == "Demo"
    assert "email" not in report["users"][0]
    post("decision", {**vote, "subject": admin}, 404)
    post("decision", {**vote, "subject": patient}, 403)
    post("decision", {**vote, "reason": "sensitive marker"}, 422)
    post("decision", {**vote, "action": "rejected", "reason": "clinic_unclear"})
    post("decision", vote, 409)
    login("doctor")
    assert client.get(PORTAL + "doctor").json()["reason"] == "clinic_unclear"
    post("doctor", {**PRACTICE, "revision": 3})
    login("admin")
    post("decision", {**vote, "revision": 4})
    assert client.get(PORTAL + "doctor", headers={"cookie": f"{COOKIE}={old}"}).status_code == 401
    login("doctor")
    post("availability", {"starts_at": "2020-01-01T05:30:00Z"}, 422)
    post("availability", slot)
    post("availability", slot, 409)
    saved = client.get(PORTAL + "doctor").json()["slots"][0]
    post("remove", {"slot": patient}, 404)
    post("remove", {"slot": saved["id"]})
    post("availability", slot)
    login("admin")
    post("decision", {**vote, "revision": 5, "action": "suspended", "reason": "review_required"})
    history = client.get(PORTAL + "admin").json()["history"]
    assert history[0]["actor"] == admin and history[0]["action"] == "suspended"
    assert conn.scalar(select(Audit.id)) is not None
    login("doctor")
    assert client.get(PORTAL + "doctor").json()["slots"] == []
    post("doctor", {**PRACTICE, "revision": 6}, 403)
    post("availability", slot, 403)
    login("admin")
    post(
        "decision", {**vote, "subject": patient, "action": "disabled", "reason": "account_request"}
    )
    assert (
        client.post(AUTH + "/login", json={**LOGIN, "email": "patient@example.test"}).status_code
        == 401
    )


def test_private_sessions_and_immutable_audit(api):
    from sqlalchemy.exc import DBAPIError

    from app.models import Audit

    client, conn = api
    assert client.post(AUTH + "/register/patient", json=DATA).status_code == 201
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 200
    old = client.cookies[COOKIE]
    client.cookies.clear()
    client.headers.update(csrf(client))
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 200
    assert client.post(PORTAL + "privacy", json={}).status_code == 403
    assert client.post(PORTAL + "privacy", headers=csrf(client), json={}).status_code == 204
    assert client.get(PORTAL + "patient").status_code == 200
    assert client.get(PORTAL + "patient", headers={"Cookie": f"{COOKIE}={old}"}).status_code == 401
    with pytest.raises(DBAPIError, match="append only"), conn.begin_nested():
        conn.execute(Audit.__table__.delete())
    assert conn.scalar(select(Audit.reason)) == "other_sessions_ended"


def test_local_demo_pair(api, monkeypatch):
    from app import seed_demo
    from app.config import Settings

    client, conn = api
    monkeypatch.setattr(seed_demo.sys, "argv", ["seed_demo", "--local-demo"])
    monkeypatch.setattr(seed_demo.sys.stdin, "isatty", lambda: False)
    monkeypatch.setattr(
        seed_demo,
        "Settings",
        lambda: Settings(database_url="postgresql+psycopg://db/carenexus", _env_file=None),
    )
    monkeypatch.setattr(seed_demo, "create_engine", lambda *a, **kw: conn)
    monkeypatch.setattr(seed_demo, "getpass", lambda prompt: LOGIN["password"])
    with pytest.raises(SystemExit):
        seed_demo.main()
    monkeypatch.setattr(seed_demo.sys.stdin, "isatty", lambda: True)
    seed_demo.main()
    assert set(conn.scalars(select(User.role))) == {Role.patient, Role.doctor}
    email = conn.scalar(select(User.email).where(User.role == Role.doctor))
    assert client.post(AUTH + "/login", json={**LOGIN, "email": email}).status_code == 200
    profile = client.get(PORTAL + "doctor").json()["profile"]
    assert profile["review"] == "pending" and profile["clinic"] == "Nexus Demo Clinic"


def test_login_limits_and_maintenance(api, monkeypatch):
    from app import security
    from app.models import AuthWindow

    client, conn = api
    assert client.post(AUTH + "/register/patient", json=DATA).status_code == 201
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 200
    client.headers.update(csrf(client))
    bad = {**LOGIN, "password": "synthetic wrong example"}
    for _ in range(9):
        assert client.post(AUTH + "/login", json=bad).status_code == 401
    blocked = client.post(AUTH + "/login", json={**LOGIN, "email": LOGIN["email"].lower()})
    assert blocked.status_code == 429 and blocked.headers["retry-after"] == "300"
    assert LOGIN["email"].lower() not in str(conn.scalars(select(AuthWindow.bucket)).all())
    monkeypatch.setattr(security, "utcnow", lambda: utcnow() + timedelta(minutes=6))
    assert client.post(AUTH + "/login", json=LOGIN).status_code == 200
    monkeypatch.setattr(security, "utcnow", lambda: utcnow() + timedelta(hours=13))
    assert client.get(AUTH + "/me").status_code == 401
    with DBSession(conn, join_transaction_mode="create_savepoint") as db:
        security.purge_expired(db)
        db.commit()
    assert conn.scalar(select(Session.id)) is None
    assert conn.scalar(select(AuthWindow.bucket)) is None


def test_origin_checks_with_valid_csrf(api):
    client, _ = api
    for headers in (
        {"Origin": "https://example.test"},
        {"Origin": "null"},
        {"Sec-Fetch-Site": "same-site"},
    ):
        assert (
            client.post(AUTH + "/register/patient", json=DATA, headers=headers).status_code == 403
        )
