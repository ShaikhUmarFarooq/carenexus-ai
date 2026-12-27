import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import delete, select

from app.accounts import Account, Credentials, Registration, create_account
from app.models import Role, Session, User, utcnow
from app.security import (
    CSRF_COOKIE,
    DUMMY_HASH,
    SESSION_COOKIE,
    SESSION_HOURS,
    Database,
    check_csrf,
    cookie_name,
    csrf_for,
    digest,
    passwords,
    require,
    reserve_attempt,
    session_token,
)

router = APIRouter(prefix="/auth", tags=["authentication"])
Current = Annotated[User, Depends(require(Role.patient, Role.doctor, Role.admin))]


def set_cookie(request: Request, response: Response, name: str, value: str) -> None:
    response.set_cookie(
        cookie_name(request, name),
        value,
        httponly=True,
        samesite="strict",
        secure=request.app.state.settings.cookie_secure,
        max_age=SESSION_HOURS * 3600 if value else 0,
    )


@router.get("/csrf")
def csrf(request: Request, response: Response) -> dict[str, str]:
    if token := session_token(request):
        return {"csrf_token": csrf_for(token)}
    nonce = secrets.token_hex(32)
    set_cookie(request, response, CSRF_COOKIE, nonce)
    return {"csrf_token": nonce}


def register(db: Database, data: Registration, role: Role) -> Account:
    reserve_attempt(db, data.email, "register")
    account = create_account(db, data, role)
    if account is None:
        raise HTTPException(409)
    return account


@router.post("/register/patient", status_code=201, dependencies=[Depends(check_csrf)])
def patient(data: Registration, db: Database) -> Account:
    return register(db, data, Role.patient)


@router.post("/register/doctor", status_code=201, dependencies=[Depends(check_csrf)])
def doctor(data: Registration, db: Database) -> Account:
    return register(db, data, Role.doctor)


def revoke(request: Request, db: Database) -> None:
    if token := session_token(request):
        db.execute(delete(Session).where(Session.token_hash == digest(token)))


@router.post("/login", dependencies=[Depends(check_csrf)])
def login(data: Credentials, request: Request, response: Response, db: Database) -> Account:
    reserve_attempt(db, data.email, "login")
    user = db.scalar(select(User).where(User.email == data.email))
    valid = passwords.verify(
        data.password.get_secret_value(), user.password_hash if user else DUMMY_HASH
    )
    if not valid or not user or not user.active:
        raise HTTPException(401)
    # Serialize issuance with operator changes after expensive password verification.
    user = db.scalar(
        select(User)
        .where(
            User.id == user.id,
            User.active,
            User.password_hash == user.password_hash,
            User.role == user.role,
            User.verified == user.verified,
        )
        .with_for_update()
    )
    if user is None:
        raise HTTPException(401)
    account = Account.model_validate(user)
    revoke(request, db)
    token = secrets.token_urlsafe(32)
    db.add(
        Session(
            user_id=user.id,
            issued_role=user.role,
            token_hash=digest(token),
            expires_at=utcnow() + timedelta(hours=SESSION_HOURS),
        )
    )
    db.commit()
    set_cookie(request, response, CSRF_COOKIE, "")
    set_cookie(request, response, SESSION_COOKIE, token)
    return account


@router.get("/me")
def current_user(user: Current) -> Account:
    return Account.model_validate(user)


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Database, user: Current) -> None:
    revoke(request, db)
    db.commit()
    set_cookie(request, response, SESSION_COOKIE, "")
