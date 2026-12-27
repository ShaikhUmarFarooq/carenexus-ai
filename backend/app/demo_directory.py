"""Operator-only local rehearsal. Never handle existing profiles or reusable credentials."""

import json
import secrets
import sys
from datetime import datetime, timedelta, timezone
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, Request, build_opener
from uuid import uuid4

from sqlalchemy import create_engine, select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.accounts import Registration, create_account
from app.config import Settings
from app.models import Role, User

PROFILES = [
    ("Mira Example", "General medicine", "Willow Demo Clinic", "Pune", 500),
    ("Neel Example", "Cardiology", "Lakeview Demo Centre", "Mumbai", 900),
    ("Tara Example", "Dermatology", "Cedar Demo Clinic", "Pune", 750),
    ("Ari Example", "Paediatrics", "Fern Demo Hospital", "Bengaluru", 600),
]


def client():
    browser = build_opener(HTTPCookieProcessor(CookieJar()))
    base = "http://127.0.0.1:8000/api/v1/"

    def post(path, **values):
        with browser.open(base + "auth/csrf", timeout=5) as csrf:
            token = json.load(csrf)["csrf_token"]
        req = Request(
            base + path,
            json.dumps(values).encode(),
            {"Content-Type": "application/json", "X-CSRF-Token": token},
        )
        with browser.open(req, timeout=10) as response:
            if response.status != 204:
                return json.load(response)

    return post


def main():
    settings = Settings()
    url = make_url(settings.database_url.get_secret_value())
    if (
        sys.argv[1:] != ["--local-demo"]
        or url.host != "db"
        or url.database != "carenexus"
        or settings.production
        or settings.cookie_secure
    ):
        raise SystemExit("Only supported in the default local Compose preview.")
    tag = uuid4().hex
    login = {"email": f"review-{tag}@example.test", "password": secrets.token_urlsafe(32)}
    engine = create_engine(url, hide_parameters=True)
    with Session(engine) as db:
        if db.scalar(select(User.id).where(User.email.like("cn008-%@example.test")).limit(1)):
            raise SystemExit("Demo profiles already provisioned.")
        operator = create_account(
            db, Registration(name="Demo review operator", **login), Role.admin
        )
        if not operator:
            raise SystemExit("Could not create a temporary operator.")
        try:
            review = client()
            review("auth/login", **login)
            tomorrow = datetime.now(timezone(timedelta(hours=5, minutes=30))) + timedelta(days=1)
            for i, (name, specialty, clinic, city, fee) in enumerate(PROFILES):
                post = client()
                credentials = {
                    "email": f"cn008-{i}-{tag}@example.test",
                    "password": secrets.token_urlsafe(32),
                }
                profile = post("auth/register/doctor", name=name, **credentials)
                post("auth/login", **credentials)
                post(
                    "portal/doctor",
                    revision=1,
                    name=name,
                    specialty=specialty,
                    clinic=clinic,
                    location=city,
                    address=f"{12 + i} Example Park, Block {i + 1}",
                    fee=fee,
                    qualifications="MBBS · Synthetic qualification",
                    registration=f"DEMO-{tag}-{i}",
                )
                review(
                    "portal/decision",
                    subject=profile["id"],
                    revision=2,
                    action="approved",
                    reason="profile_complete",
                )
                post("auth/login", **credentials)
                for day in (0, 1, 3, 6, 13, 20, 27):
                    for hour in (9, 11, 14, 16):
                        start = (tomorrow + timedelta(days=day)).replace(
                            hour=hour + i, minute=0, second=0, microsecond=0
                        )
                        post("portal/availability", starts_at=start.isoformat(), publish=True)
                post("auth/logout")
        finally:
            db.get(User, operator.id).active = False
            db.commit()
    print("Created four fictional listings. Rehearsal administrator disabled.")


if __name__ == "__main__":
    main()
