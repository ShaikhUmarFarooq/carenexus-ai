"""Self-service profiles, private schedules and administrator-only internal review."""

from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import defer

from app.models import Appointment, Audit, Role, Session, Slot, User, utcnow
from app.security import Database, digest, require, session_token

router = APIRouter(prefix="/portal", tags=["portals"])
Patient = Annotated[User, Depends(require(Role.patient))]
Doctor = Annotated[User, Depends(require(Role.doctor))]
Admin = Annotated[User, Depends(require(Role.admin))]
Member = Annotated[User, Depends(require(*Role))]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, hide_input_in_errors=True)

    @field_validator("*")
    @classmethod
    def printable(cls, value):
        if isinstance(value, str) and not value.isprintable():
            raise ValueError("Invalid characters")
        return value


class Personal(Input):
    revision: int = Field(strict=True, ge=1)
    name: str = Field(min_length=1, max_length=120)
    location: str = Field(max_length=200)


class Professional(Personal):
    address: str = Field(default="", max_length=200)
    location: str = Field(min_length=1, max_length=200)
    clinic: str = Field(min_length=1, max_length=150)
    specialty: str = Field(min_length=1, max_length=100)
    qualifications: str = Field(min_length=1, max_length=250)
    registration: str = Field(min_length=3, max_length=80)
    fee: int = Field(strict=True, ge=0, le=1000000)


class Profile(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    location: str | None
    revision: int


class Practice(Profile):
    address: str | None
    clinic: str | None
    specialty: str | None
    qualifications: str | None
    registration: str | None
    fee: int | None
    review: str
    active: bool


class Window(BaseModel):
    published: bool
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    starts_at: datetime


class Schedule(BaseModel):
    profile: Practice
    slots: list[Window]
    reason: str | None


class UserRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    role: Role
    active: bool
    revision: int


class Event(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    actor: UUID
    subject: UUID
    action: str
    reason: str
    created_at: datetime
    revision: int


class Directory(BaseModel):
    users: list[UserRow]
    doctors: list[Practice]
    history: list[Event]
    totals: dict[str, int]


def record(db: Database, actor: User, target: User, action: str, reason: str) -> None:
    db.add(
        Audit(
            actor=actor.id,
            subject=target.id,
            action=action,
            reason=reason,
            revision=target.revision,
        )
    )
    db.commit()


@router.get("/patient")
def patient(user: Patient) -> Profile:
    return Profile.model_validate(user)


@router.get("/doctor")
def doctor(db: Database, user: Doctor) -> Schedule:
    slots = db.scalars(
        select(Slot)
        .where(Slot.doctor_id == user.id, Slot.starts_at > utcnow(), ~occupied())
        .order_by(Slot.starts_at)
    )
    reason = db.scalar(
        select(Audit.reason)
        .where(Audit.subject == user.id, Audit.action == user.review)
        .order_by(Audit.created_at.desc())
        .limit(1)
    )
    return Schedule(
        profile=Practice.model_validate(user),
        slots=[Window.model_validate(s) for s in slots],
        reason=reason,
    )


def save(db: Database, user: User, data: Personal) -> None:
    if user.revision != data.revision:
        raise HTTPException(409)
    if user.review == "suspended":
        raise HTTPException(403)
    if user.role == Role.doctor and db.scalar(
        select(Appointment.id)
        .where(Appointment.doctor_id == user.id, Appointment.status == "confirmed")
        .limit(1)
    ):
        raise HTTPException(409)
    for key, value in data.model_dump(exclude={"revision"}).items():
        setattr(user, key, value)
    if user.role == Role.doctor:
        user.listing = None
        user.verified = False
        user.review = "pending"
        db.execute(delete(Slot).where(Slot.doctor_id == user.id))
    user.revision += 1
    record(db, user, user, "profile", "submitted")


@router.post("/patient", status_code=204)
def update_patient(db: Database, user: Patient, data: Personal) -> None:
    save(db, user, data)


@router.post("/doctor", status_code=204)
def update_doctor(db: Database, user: Doctor, data: Professional) -> None:
    save(db, user, data)


@router.post("/privacy", status_code=204)
def end_other_sessions(request: Request, db: Database, user: Member) -> None:
    db.execute(
        delete(Session).where(
            Session.user_id == user.id, Session.token_hash != digest(session_token(request))
        )
    )
    record(db, user, user, "sessions", "other_sessions_ended")


def occupied():
    return (
        select(Appointment.id)
        .where(Appointment.slot_id == Slot.id, Appointment.status == "confirmed")
        .exists()
    )


class Start(Input):
    publish: bool = Field(default=False, strict=True)
    starts_at: AwareDatetime


class Removal(Input):
    slot: UUID


def approved(user: Doctor) -> User:
    if not user.verified or user.review != "approved":
        raise HTTPException(403)
    return user


Approved = Annotated[User, Depends(approved)]


@router.post("/availability", status_code=204)
def add_slot(db: Database, user: Approved, data: Start) -> None:
    start = data.starts_at.astimezone(UTC)
    now = utcnow()
    if (
        not now < start < now + timedelta(days=366)
        or start.minute % 30
        or start.second
        or start.microsecond
    ):
        raise HTTPException(422)
    if data.publish:
        user.listing = user.listing or uuid4()
    result = db.scalar(
        insert(Slot)
        .values(doctor_id=user.id, starts_at=start, duration=30, published=data.publish)
        .on_conflict_do_nothing()
        .returning(Slot.id)
    )
    if not result:
        raise HTTPException(409)
    record(db, user, user, "availability", "added")


@router.post("/publish", status_code=204)
def publish(db: Database, user: Approved, data: Removal) -> None:
    if not db.scalar(
        update(Slot)
        .where(
            Slot.id == data.slot,
            Slot.doctor_id == user.id,
            Slot.starts_at > utcnow(),
            ~Slot.published,
        )
        .values(published=True)
        .returning(Slot.id)
    ):
        raise HTTPException(409)
    user.listing = user.listing or uuid4()
    record(db, user, user, "availability", "published")


@router.post("/remove", status_code=204)
def remove_slot(db: Database, user: Approved, data: Removal) -> None:
    if not db.scalar(
        delete(Slot)
        .where(Slot.doctor_id == user.id, Slot.id == data.slot, ~occupied())
        .returning(Slot.id)
    ):
        raise HTTPException(404)
    record(db, user, user, "availability", "removed")


@router.get("/admin")
def directory(db: Database, user: Admin) -> Directory:
    users = list(
        db.scalars(
            select(User)
            .options(defer(User.password_hash), defer(User.email))
            .order_by(User.created_at.desc())
        )
    )
    doctors = [Practice.model_validate(u) for u in users if u.role == Role.doctor]
    history = db.scalars(
        select(Audit)
        .where(Audit.actor != Audit.subject)
        .order_by(Audit.created_at.desc())
        .limit(100)
    )
    return Directory(
        users=[UserRow.model_validate(u) for u in users],
        doctors=doctors,
        history=[Event.model_validate(e) for e in history],
        totals={
            "accounts": len(users),
            "patients": sum(u.role == Role.patient for u in users),
            "doctors": len(doctors),
            "approved": sum(d.review == "approved" for d in doctors),
            "pending": sum(
                d.active and d.review == "pending" and d.registration is not None for d in doctors
            ),
        },
    )


# Fixed reason codes keep free text and identifying evidence out of the audit trail.
REASONS = {
    "approved": {"profile_complete", "corrections_checked"},
    "rejected": {"registration_unclear", "qualification_mismatch", "clinic_unclear"},
    "suspended": {"review_required", "policy_concern"},
    "pending": {"reopened"},
    "disabled": {"security_review", "account_request"},
    "enabled": {"access_restored"},
}


class Decision(Input):
    subject: UUID
    revision: int = Field(strict=True, ge=1)
    action: Literal["approved", "rejected", "suspended", "pending", "enabled", "disabled"]
    reason: str = Field(max_length=48)


@router.post("/decision", status_code=204)
def decision(db: Database, user: Admin, data: Decision) -> None:
    if data.reason not in REASONS[data.action]:
        raise HTTPException(422)
    target = db.scalar(
        select(User).where(User.id == data.subject, User.role != Role.admin).with_for_update()
    )
    if not target:
        raise HTTPException(404)
    if target.revision != data.revision:
        raise HTTPException(409)
    if data.action in ("enabled", "disabled"):
        if target.active == (data.action == "enabled"):
            raise HTTPException(409)
        target.active = data.action == "enabled"
    else:
        if target.role != Role.doctor or not target.active:
            raise HTTPException(403)
        allowed = {
            "pending": {"approved", "rejected"},
            "approved": {"suspended"},
            "suspended": {"pending"},
            "rejected": {"pending"},
        }
        if data.action not in allowed[target.review] or not all(
            (
                target.registration,
                target.clinic,
                target.specialty,
                target.qualifications,
                target.location,
                target.fee is not None,
            )
        ):
            raise HTTPException(409)
        target.review = data.action
        target.verified = data.action == "approved"
    if not target.active or not target.verified:
        # Preserve historical snapshots and release capacity before retiring slots.
        owner = Appointment.doctor_id if target.role == Role.doctor else Appointment.patient_id
        if not target.active or target.role == Role.doctor:
            db.execute(
                update(Appointment)
                .where(owner == target.id, Appointment.status == "confirmed")
                .values(status="cancelled")
            )
        target.listing = None
        db.execute(delete(Slot).where(Slot.doctor_id == target.id))
    target.revision += 1
    record(db, user, target, data.action, data.reason)
