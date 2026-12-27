import re
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Role, User
from app.security import passwords


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)
    email: str = Field(max_length=254)
    password: SecretStr = Field(min_length=12, max_length=128)

    @field_validator("email")
    @classmethod
    def canonical_address(cls, value: str) -> str:
        value = value.strip()
        local, _, domain = value.partition("@")
        labels = domain.split(".")
        if (
            not value.isascii()
            or not re.fullmatch(r"[\w.+%-]{1,64}", local)
            or local.startswith(".")
            or local.endswith(".")
            or ".." in local
            or len(labels) < 2
            or not re.fullmatch("[a-zA-Z]{2,63}", labels[-1])
            or any(
                not re.fullmatch("[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?", label)
                for label in labels
            )
        ):
            raise ValueError("Invalid email")
        return value.lower()

    @field_validator("password")
    @classmethod
    def nonblank(cls, value: SecretStr) -> SecretStr:
        if not value.get_secret_value().strip():
            raise ValueError("Blank password")
        return value


class Registration(Credentials):
    name: str = Field(max_length=120)

    @field_validator("name")
    @classmethod
    def display_name(cls, value: str) -> str:
        if not value.strip() or not value.isprintable():
            raise ValueError("Invalid name")
        return value.strip()


class Account(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    email: str
    name: str
    role: Role
    verified: bool


def create_account(db: Session, data: Registration, role: Role) -> Account | None:
    statement = (
        insert(User)
        .values(
            name=data.name,
            email=data.email,
            role=role,
            verified=False,
            password_hash=passwords.hash(data.password.get_secret_value()),
        )
        .on_conflict_do_nothing(index_elements=[User.email])
        .returning(User)
    )
    user = db.scalar(statement)
    if user is None:
        return None
    result = Account.model_validate(user)
    db.commit()
    return result
