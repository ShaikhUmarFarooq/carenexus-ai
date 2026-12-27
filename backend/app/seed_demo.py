"""Create a fresh synthetic pair using a local operator-selected demo password."""

import sys
import warnings
from getpass import GetPassWarning, getpass
from uuid import uuid4

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.accounts import Registration
from app.config import Settings
from app.models import Role, User
from app.security import passwords


def main() -> None:
    settings = Settings()
    if settings.production:
        raise SystemExit("Synthetic seeding is local only.")
    url = make_url(settings.database_url.get_secret_value())
    if (
        not sys.stdin.isatty()
        or sys.argv[1:] != ["--local-demo"]
        or url.host not in {"db", "127.0.0.1", "localhost"}
        or url.database != "carenexus"
    ):
        raise SystemExit("Use the local development terminal and --local-demo.")
    warnings.simplefilter("error", GetPassWarning)
    secret = getpass("New password for this synthetic pair only (12–128 characters): ")
    if secret != getpass("Repeat password: "):
        raise SystemExit("Passwords differ.")
    tag = uuid4().hex[:10]
    with Session(create_engine(url, hide_parameters=True)) as db, db.begin():
        for role, name in [(Role.patient, "River Example"), (Role.doctor, "Sage Example")]:
            data = Registration(name=name, email=f"{role}-{tag}@example.test", password=secret)
            user = User(
                name=data.name,
                email=data.email,
                role=role,
                location="Pune",
                password_hash=passwords.hash(secret),
            )
            if role == Role.doctor:
                user.specialty = "General medicine"
                user.clinic = "Nexus Demo Clinic"
                user.qualifications = "Demo MBBS"
                user.registration = "DEMO-" + tag
                user.fee = 600
            db.add(user)
    print(f"Created patient-{tag}@example.test and doctor-{tag}@example.test")


if __name__ == "__main__":
    main()
