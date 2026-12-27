import hashlib
import re
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher
from sqlalchemy import case, delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session as DBSession

from app.database import get_db
from app.models import AuthWindow, Role, Session, User, utcnow

passwords = PasswordHash((Argon2Hasher(),))
DUMMY_HASH = passwords.hash(secrets.token_urlsafe())
CSRF_COOKIE = "carenexus_csrf"
SESSION_COOKIE = "carenexus_session"
SESSION_HOURS = 12
Database = Annotated[DBSession, Depends(get_db)]


def cookie_name(request: Request, name: str) -> str:
    return "__Host-" + name if request.app.state.settings.cookie_secure else name


def session_token(request: Request) -> str:
    return request.cookies.get(cookie_name(request, SESSION_COOKIE), "")


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def csrf_for(raw: str) -> str:
    return digest("csrf:" + raw)


def check_csrf(request: Request) -> None:
    token = session_token(request)
    expected = csrf_for(token) if token else request.cookies.get(cookie_name(request, CSRF_COOKIE))
    supplied = request.headers.get("x-csrf-token", "")
    if (
        not expected
        or not re.fullmatch("[a-f0-9]{64}", expected)
        or not supplied.isascii()
        or not secrets.compare_digest(supplied, expected)
    ):
        raise HTTPException(403)


def get_user(request: Request, db: Database) -> User:
    token = session_token(request)
    if not token:
        raise HTTPException(401)
    write = request.method not in ("GET", "HEAD", "OPTIONS")
    query = (
        select(User)
        .join(Session)
        .where(
            Session.token_hash == digest(token),
            Session.expires_at > utcnow(),
            User.active,
            Session.issued_role == User.role,
        )
    )
    user = db.scalar(query.with_for_update() if write else query)
    if user is None:
        raise HTTPException(401)
    if write:
        check_csrf(request)
    return user


def require(*roles: Role):
    def dependency(user: Annotated[User, Depends(get_user)]) -> User:
        if user.role not in roles:
            raise HTTPException(403)
        return user

    return dependency


def purge_expired(db: Database) -> None:
    """Bound maintenance work. Do not wait for a request holding a session lock."""
    now = utcnow()
    for table, key, expiry in (
        (Session, Session.id, Session.expires_at),
        (AuthWindow, AuthWindow.bucket, AuthWindow.expires),
    ):
        stale = (
            select(key)
            .where(expiry <= now)
            .order_by(expiry)
            .limit(250)
            .with_for_update(skip_locked=True)
        )
        db.execute(delete(table).where(key.in_(stale)).execution_options(synchronize_session=False))


def reserve_attempt(db: Database, email: str, operation: str) -> None:
    """Charge before Argon2 even on failed or unknown accounts. No proxy IP trust."""
    now = utcnow()
    for bucket, cap, seconds in (("auth", 120, 60), (digest(operation + ":" + email), 10, 300)):
        expiry = now + timedelta(seconds=seconds)
        reset = AuthWindow.expires <= now
        query = insert(AuthWindow).values(bucket=bucket, attempts=1, expires=expiry)
        query = query.on_conflict_do_update(
            index_elements=[AuthWindow.bucket],
            set_={
                "attempts": case((reset, 1), else_=AuthWindow.attempts + 1),
                "expires": case((reset, expiry), else_=AuthWindow.expires),
            },
            where=reset | (AuthWindow.attempts < cap),
        ).returning(AuthWindow.attempts)
        if db.scalar(query) is None:
            db.rollback()
            raise HTTPException(429, headers={"Retry-After": str(seconds)})
    db.commit()
