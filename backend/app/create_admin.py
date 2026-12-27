"""Local operator command. Never promote an existing account."""

import sys
import warnings
from getpass import GetPassWarning, getpass

from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.accounts import Registration, create_account
from app.config import Settings
from app.models import Role


def main() -> None:
    if not sys.stdin.isatty() or len(sys.argv) != 1:
        raise SystemExit("Use an interactive terminal without arguments.")
    warnings.simplefilter("error", GetPassWarning)
    try:
        email = input("Administrator email: ")
        name = input("Display name: ")
        password = getpass("Password: ")
        if password != getpass("Repeat password: "):
            raise SystemExit("Passwords differ.")
        data = Registration(email=email, name=name, password=password)
        engine = create_engine(Settings().database_url.get_secret_value(), hide_parameters=True)
        with Session(engine) as db:
            if create_account(db, data, Role.admin) is None:
                raise SystemExit("Email already registered. No changes made.")
    except (GetPassWarning, EOFError, ValidationError, SQLAlchemyError):
        raise SystemExit("Provisioning failed. Check terminal, inputs and database.") from None
    print("Administrator created.")


if __name__ == "__main__":
    main()
