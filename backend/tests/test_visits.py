"""Use independent HTTP clients and committed transactions on a fresh database."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from datetime import timedelta
from pathlib import Path
from threading import Barrier
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.accounts import Registration, create_account
from app.api import visits
from app.config import Settings
from app.main import create_app
from app.models import Role, Slot, utcnow

pytestmark = pytest.mark.integration
API = "/api/v1/portal/"
AUTH = "/api/v1/auth/"


@pytest.fixture
def isolated(postgres):
    base = make_url(postgres.database_url.get_secret_value())
    assert base.database.endswith("_test")
    name = "cn008_" + uuid4().hex
    control = create_engine(base, isolation_level="AUTOCOMMIT")
    engine = create_engine(base.set(database=name))
    try:
        with control.connect() as conn:
            conn.execute(text("CREATE DATABASE " + name))
        try:
            with engine.begin() as conn:
                config = Config(Path(__file__).parents[1] / "alembic.ini")
                config.attributes["connection"] = conn
                command.upgrade(config, "head")
            yield engine
        finally:
            engine.dispose()
            with control.connect() as conn:
                conn.execute(text("DROP DATABASE " + name))
    finally:
        control.dispose()


def test_full_journey(isolated, monkeypatch):
    config = Settings(
        database_url=isolated.url.render_as_string(hide_password=False),
        public_origin="https://preview.example.test",
        production=True,
        worker_token=uuid4().hex + uuid4().hex,
        _env_file=None,
    )
    secret = uuid4().hex
    with ExitStack() as stack:

        def login(role, tag):
            client = stack.enter_context(
                TestClient(create_app(config), base_url="https://testserver")
            )
            credentials = {"email": tag + "@example.test", "password": secret}
            with Session(isolated) as db:
                user = create_account(db, Registration(**credentials, name=tag), role)

            def signin():
                client.headers["x-csrf-token"] = client.get(AUTH + "csrf").json()["csrf_token"]
                assert client.post(AUTH + "login", json=credentials).status_code == 200
                client.headers["x-csrf-token"] = client.get(AUTH + "csrf").json()["csrf_token"]

            signin()
            return client, user, signin

        admin, _, _ = login(Role.admin, "operator")
        doctor, account, signin = login(Role.doctor, "specialist")
        other, _, other_login = login(Role.doctor, "other")
        patient_accounts = [login(Role.patient, tag) for tag in ("first", "second")]
        patients = [p[0] for p in patient_accounts]
        anon = stack.enter_context(TestClient(create_app(config), base_url="https://testserver"))

        def directory():
            return anon.get(API + "directory").json()

        assert anon.get(API + "visits").status_code == 401
        assert (
            doctor.post(
                API + "doctor",
                json={
                    "name": "Example",
                    "registration": "PRIVATE",
                    "specialty": "Medicine",
                    "qualifications": "Synthetic",
                    "clinic": "Demo Clinic",
                    "address": "42 Demo Lane",
                    "location": "Pune",
                    "fee": 450,
                    "revision": 1,
                },
            ).status_code
            == 204
        )
        assert directory() == []
        vote = {
            "subject": str(account.id),
            "revision": 2,
            "action": "approved",
            "reason": "profile_complete",
        }
        assert admin.post(API + "decision", json=vote).status_code == 204
        signin()
        first = (utcnow() + timedelta(days=1)).replace(minute=0, second=0, microsecond=0)
        for i in range(5):
            assert (
                doctor.post(
                    API + "availability",
                    json={"starts_at": (first + timedelta(hours=i)).isoformat(), "publish": i != 4},
                ).status_code
                == 204
            )
        entry = directory()[0]
        assert len(entry["slots"]) == 4 and not entry["reviews"]
        for marker in ("PRIVATE", "example.test", str(account.id), "patient", "registration"):
            assert marker not in str(entry)

        def book(i):
            return {"listing": entry["listing"], "fee": 450, "slot": entry["slots"][i]["id"]}

        def post(client, path, body):
            return client.post(API + path, json=body)

        assert post(doctor, "book", book(0)).status_code == 403
        assert post(patients[0], "book", {**book(0), "patient_id": str(uuid4())}).status_code == 422
        assert post(patients[0], "book", {**book(0), "fee": 1}).status_code == 409
        private = doctor.get(API + "doctor").json()["slots"][-1]
        assert not private["published"]
        assert post(patients[0], "book", {**book(0), "slot": private["id"]}).status_code == 409
        with Session(isolated) as db:
            expired = Slot(
                doctor_id=account.id, starts_at=first - timedelta(days=3), published=True
            )
            db.add(expired)
            db.commit()
            assert (
                post(patients[0], "book", {**book(0), "slot": str(expired.id)}).status_code == 409
            )
        assert directory()[0]["slots"] == entry["slots"]
        barrier = Barrier(2)

        def race(client):
            barrier.wait(timeout=10)
            return post(client, "book", book(0))

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(race, patients))
        assert sorted(r.status_code for r in results) == [201, 409]
        idx = next(i for i, r in enumerate(results) if r.status_code == 201)
        owner, outsider = patients[idx], patients[1 - idx]
        ref = results[idx].json()["reference"]
        change = {"reference": ref, "slot": book(0)["slot"], "action": "cancel"}
        feedback = {"reference": ref, "rating": 5, "feedback": "private comment"}
        assert len(directory()[0]["slots"]) == 3
        assert post(doctor, "remove", {"slot": book(0)["slot"]}).status_code == 404
        assert other.get(API + "visits").status_code == 403
        assert outsider.get(API + "visits").json() == []
        assert post(outsider, "transition", change).status_code == 404
        assert post(owner, "review", feedback).status_code == 409
        assert post(doctor, "transition", {**change, "action": "complete"}).status_code == 409
        taken = post(outsider, "book", book(1)).json()["reference"]
        move = {"move": ref, "previous": book(0)["slot"]}
        assert post(owner, "book", {**move, **book(1)}).status_code == 409
        assert owner.get(API + "visits").json()[0]["slot"] == move["previous"]
        assert post(owner, "book", {**move, **book(2)}).status_code == 201
        assert post(owner, "transition", change).status_code == 409
        assert (
            post(
                doctor, "transition", {**change, "reference": taken, "slot": book(1)["slot"]}
            ).status_code
            == 204
        )
        another = post(outsider, "book", book(0)).json()["reference"]
        assert post(outsider, "transition", {**change, "reference": another}).status_code == 204
        missed = post(outsider, "book", book(1)).json()["reference"]
        assert doctor.get(API + "visits").json()[-1]["patient"] in ("first", "second")
        monkeypatch.setattr(visits, "utcnow", lambda: first + timedelta(hours=2))
        finish = {**change, "slot": book(2)["slot"], "action": "complete"}
        assert post(owner, "transition", finish).status_code == 409
        assert post(doctor, "transition", {**finish, "action": "no_show"}).status_code == 409
        assert post(doctor, "transition", finish).status_code == 204
        assert post(doctor, "transition", finish).status_code == 409
        assert (
            post(
                doctor,
                "transition",
                {"action": "no_show", "reference": missed, "slot": book(1)["slot"]},
            ).status_code
            == 204
        )
        assert post(outsider, "review", {**feedback, "reference": missed}).status_code == 409
        assert post(outsider, "review", feedback).status_code == 404
        assert post(owner, "review", feedback).status_code == 204
        assert post(owner, "review", feedback).status_code == 409
        assert directory()[0]["rating"] == 5 and "private comment" not in str(directory())
        from io import BytesIO

        from pypdf import PdfReader
        from sqlalchemy.exc import DBAPIError

        medicine = dict(
            name="Sample Alpha",
            strength="Demo A",
            route="Demo route",
            dosage="Unit A",
            instructions="Synthetic instruction",
            start="2030-01-01",
            end="2030-01-02",
            frequency=2,
            times=["08:00", "16:00"],
            days=2,
        )
        data = dict(
            visit=ref,
            previous=None,
            content=dict(
                notes="confidential",
                symptoms="test",
                assessment="Demo only",
                treatment="Example",
                precautions="",
                follow_up=None,
                medicines=[medicine, {**medicine, "name": "Sample Beta"}],
            ),
        )

        def history(client):
            return client.get(API + "records").json()

        assert admin.get(API + "records").status_code == 403
        assert anon.get(API + "records").status_code == 401
        assert post(owner, "draft", data).status_code == 403
        assert post(doctor, "draft", {**data, "visit": missed}).status_code == 404
        for patch in (dict(days=3), dict(times=["08:00", "08:00"]), dict(times=["as needed"])):
            bad = {**data, "content": {**data["content"], "medicines": [{**medicine, **patch}]}}
            assert post(doctor, "draft", bad).status_code == 422
        assert post(doctor, "draft", data).status_code == 204
        assert history(owner) == []
        old = history(doctor)[0]["draft"]
        assert post(doctor, "draft", {**data, "previous": old}).status_code == 204
        choice = dict(visit=ref, draft=old, approve="issue")
        assert post(doctor, "issue", choice).status_code == 409
        choice["draft"] = history(doctor)[0]["draft"]
        assert post(owner, "issue", choice).status_code == 403
        with ThreadPoolExecutor(max_workers=2) as pool:
            attempts = list(pool.map(lambda _: post(doctor, "issue", choice).status_code, range(2)))
        assert sorted(attempts) == [204, 409]
        item = history(owner)[0]
        assert item["content"] == data["content"] and history(outsider) == []
        doc = dict(release=item["release"], format="screen")
        for client in [admin, other, outsider, anon]:
            assert post(client, "document", doc).status_code in (401, 403, 404)

        import base64

        import zxingcpp
        from PIL import Image

        def token(body):
            result = post(owner, "document", body).json()
            decoded = zxingcpp.read_barcode(
                Image.open(BytesIO(base64.b64decode(result["qr"]))).convert("L")
            )
            assert decoded and decoded.text == result["url"]
            assert result["url"].startswith("https://preview.example.test/verify#")
            return result["url"].split("#")[1]

        def verify(key):
            return post(anon, "verify", dict(token=key)).json()

        code = token(doc)
        assert verify(code) == dict(status="valid")
        assert verify("a" * 43) == dict(status="unknown")
        file = post(owner, "document", {**doc, "format": "pdf"})
        pages = PdfReader(BytesIO(file.content)).pages
        printed = "".join(page.extract_text() for page in pages)
        for expected in ["Sample Alpha", "Sample Beta", "08:00", item["release"], "VALID"]:
            assert expected in printed
        with Session(isolated) as db:
            assert db.scalar(text("select count(*) from carenexus.medication_schedules")) == 2
            for table in ["clinical_drafts", "releases", "clinical_events", "medication_schedules"]:
                with pytest.raises(DBAPIError):
                    db.execute(text("DELETE FROM carenexus." + table))
                db.rollback()
            assert "confidential" not in str(
                db.execute(text("select * from carenexus.clinical_events")).all()
            )

        from sqlalchemy import func, select

        from app.api import adherence
        from app.models import Dose, Notice

        def ask(client, message, **kwargs):
            return post(client, "assist", dict(message=message, **kwargs))

        assert ask(doctor, "Find a doctor").status_code == 403
        assert ask(anon, "Show my doses").status_code == 401
        assert ask(owner, "My checklist", patient_id=str(uuid4())).status_code == 422
        result = ask(owner, "Find a general physician in Pune under ₹500").json()
        assert result["route"] == "discovery" and result["matches"][0]["listing"]["fee"] == 450
        assert not ask(owner, "Doctor in Pune under ₹400").json()["matches"]
        question = dict(source=item["release"])
        reply = ask(owner, "Explain my prescription", **question).json()
        assert reply["medicines"] == data["content"]["medicines"]
        assert "confidential" not in str(reply)
        assert not ask(outsider, "Explain my prescription", **question).json()["medicines"]
        assert ask(owner, "How long?", **question).json()["source"] == item["release"]
        assert ask(owner, "Show my reminders").json()["route"] == "reminders"
        assert anon.post("/internal/tick").status_code == 403
        assert owner.post("/internal/tick").status_code == 403
        prefs = dict(consent=True, enabled=True)
        assert post(owner, "preferences", prefs).status_code == 204
        with Session(isolated) as db:
            jobs = db.scalars(select(Dose).order_by(Dose.due)).all()
            assert len(jobs) == 8
            first_job, second_job = jobs[0].id, jobs[1].id
            due = jobs[0].due

        def mark(client, id, action):
            return post(client, "dose", dict(id=str(id), action=action)).status_code

        assert mark(outsider, first_job, "cancel") == 404
        assert mark(owner, first_job, "cancel") == 204
        assert mark(owner, second_job, "taken") == 409
        assert owner.post(AUTH + "logout").status_code == 204

        def work(now):
            with Session(isolated) as db:
                adherence.dispatch(db, lambda: now)

        def total():
            with Session(isolated) as db:
                return db.scalar(select(func.count()).select_from(Notice))

        # Roll back each simulated restriction so the same due occurrence can be
        # contested independently without touching a development account.
        for sql in [
            "UPDATE carenexus.users SET active=false WHERE role='patient'",
            "UPDATE carenexus.reminder_settings SET enabled=false",
            "UPDATE carenexus.doses SET due=due - interval '1 minute'",
        ]:
            with isolated.connect() as conn:
                outer = conn.begin()
                conn.execute(text(sql))
                with Session(conn, join_transaction_mode="create_savepoint") as db:
                    adherence.dispatch(db, lambda: due)
                assert conn.scalar(select(func.count()).select_from(Notice)) == 0
                outer.rollback()

        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(work, [due, due]))
        work(due)
        assert total() == 1
        patient_accounts[idx][2]()
        with monkeypatch.context() as clock:
            clock.setattr(adherence, "utcnow", lambda: due)
            entries = owner.get(API + "medications").json()["items"]
            assert sum(x["notified"] for x in entries) == 1 and all(
                not x["report"] for x in entries
            )
            assert mark(owner, second_job, "read") == 204
            assert mark(owner, second_job, "taken") == 204
            assert mark(owner, second_job, "skipped") == 409
            assert mark(owner, first_job, "missed") == 204
        assert post(owner, "preferences", dict(consent=False, enabled=False)).status_code == 204
        work(due + timedelta(hours=8))
        assert total() == 1
        assert post(owner, "preferences", prefs).status_code == 204
        assert post(doctor, "draft", {**data, "previous": choice["draft"]}).status_code == 204
        choice["draft"] = history(doctor)[0]["draft"]
        assert post(doctor, "issue", choice).status_code == 204
        assert verify(code) == dict(status="superseded")
        second = history(owner)[0]["release"]
        key = token(dict(release=second, format="screen"))

        # A different approved doctor must have both an open appointment and a grant.
        with Session(isolated) as db:
            from sqlalchemy import select

            from app.models import User

            other_id = str(db.scalar(select(User.id).where(User.name == "other")))
        assert (
            post(
                other,
                "doctor",
                dict(
                    name="Second",
                    registration="DEMO",
                    specialty="Example",
                    qualifications="Test",
                    clinic="Demo",
                    location="Pune",
                    fee=450,
                    revision=1,
                ),
            ).status_code
            == 204
        )
        assert post(admin, "decision", {**vote, "subject": other_id}).status_code == 204
        other_login()
        assert (
            post(
                other,
                "availability",
                dict(starts_at=(first + timedelta(days=3)).isoformat(), publish=True),
            ).status_code
            == 204
        )
        listing = next(i for i in directory() if i["name"] == "Second")
        target = post(
            owner, "book", dict(listing=listing["listing"], fee=450, slot=listing["slots"][0]["id"])
        ).json()["reference"]
        grant = dict(release=second, target=target, slot=listing["slots"][0]["id"], active=True)

        def shared():
            return post(other, "shared", dict(target=target)).json()

        assert shared() == []
        assert post(outsider, "share", grant).status_code == 404
        assert post(owner, "share", {**grant, "slot": str(uuid4())}).status_code == 404
        assert post(owner, "share", grant).status_code == 204
        assert len(shared()) == 1 and shared()[0]["release"] == second
        assert post(other, "document", dict(release=second, format="pdf")).status_code == 404
        assert post(owner, "share", {**grant, "active": False}).status_code == 204
        assert shared() == []
        revoke = dict(release=second, reason="entered_in_error")
        assert post(other, "revoke", revoke).status_code == 404
        assert post(doctor, "revoke", revoke).status_code == 204
        work(due + timedelta(days=1))
        assert total() == 1
        assert not ask(owner, "Explain my prescription", source=second).json()["medicines"]
        assert verify(key) == dict(status="revoked")
        assert verify(code) == dict(status="superseded")
        assert (
            post(
                owner,
                "transition",
                dict(reference=target, slot=listing["slots"][0]["id"], action="cancel"),
            ).status_code
            == 204
        )
        assert (
            post(
                admin,
                "decision",
                {
                    **vote,
                    "subject": other_id,
                    "action": "suspended",
                    "revision": 3,
                    "reason": "review_required",
                },
            ).status_code
            == 204
        )
        # A notes-only follow-up release must never accidentally issue medicines.
        notes = {
            **data,
            "previous": choice["draft"],
            "content": {**data["content"], "follow_up": "2030-01-05", "medicines": []},
        }
        assert post(doctor, "draft", notes).status_code == 204
        choice["draft"] = history(doctor)[0]["draft"]
        assert post(doctor, "issue", choice).status_code == 422
        assert post(doctor, "issue", {**choice, "approve": "release_notes"}).status_code == 204
        assert history(owner)[0]["content"] == notes["content"]
        assert verify(key) == dict(status="revoked")
        with Session(isolated) as db:
            with pytest.raises(DBAPIError):
                db.execute(text("UPDATE carenexus.clinical_drafts SET patient='changed'"))
            db.rollback()
            events = db.scalars(text("SELECT action FROM carenexus.clinical_events")).all()
            assert {"grant", "withdraw", "issue", "revoke", "history_read", "denied", "pdf"} <= set(
                events
            )
            assert events.count("issue") == 2
        assert "agent:discovery:demo" in events and "tool:directory" in events
        assert "agent:explanation:demo" in events and "tool:source" in events
        assert "agent:reminders:demo" in events and "tool:checklist" in events
        assert "worker_suppressed" in events and events.count("worker_delivered") == 1
        for _ in range(15):
            if ask(owner, "Show checklist").status_code == 429:
                break
        else:
            pytest.fail("Assistant limit missing")
        assert post(owner, "book", book(3)).status_code == 201
        assert (
            post(
                admin,
                "decision",
                {**vote, "action": "suspended", "revision": 3, "reason": "review_required"},
            ).status_code
            == 204
        )
        assert directory() == []
        assert post(outsider, "book", book(3)).status_code == 409
        assert doctor.get(API + "visits").status_code == 401
        signin()
        assert doctor.get(API + "visits").status_code == 403
        assert post(doctor, "issue", choice).status_code == 403
        assert post(doctor, "document", doc).status_code == 403
        assert history(owner)[0]["content"] == notes["content"]
        assert [v["status"] for v in owner.get(API + "visits").json()] == [
            "completed",
            "cancelled",
            "cancelled",
        ]
