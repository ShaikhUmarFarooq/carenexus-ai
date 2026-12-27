"""Clinical operations. Visit authority and explicitly delegated history are separate."""

import base64
import secrets
from datetime import date, datetime, timedelta
from threading import Lock
from time import monotonic
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import select
from sqlalchemy.orm import load_only

from app.api.portal import Doctor, Input, Patient
from app.api.visits import Participant, scope
from app.models import (
    Appointment,
    ClinicalEvent,
    Draft,
    Release,
    Role,
    Schedule,
    Share,
    User,
    Withdrawal,
    utcnow,
)
from app.printout import pdf, qr
from app.security import Database

router = APIRouter(prefix="/portal", tags=["records"])
Short = Annotated[str, Field(min_length=1, max_length=100)]
Text = Annotated[str, Field(max_length=1200)]
Clock = Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
Day = Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}$")]


class Medicine(Input):
    name: Short
    strength: Short
    dosage: Short
    route: Short
    instructions: str = Field(min_length=1, max_length=500)
    frequency: int = Field(strict=True, ge=1, le=12)
    times: list[Clock] = Field(min_length=1, max_length=12)
    start: Day
    end: Day
    days: int = Field(strict=True, ge=1, le=366)

    @model_validator(mode="after")
    def consistent(self):
        if (
            len(self.times) != self.frequency
            or len(set(self.times)) != self.frequency
            or (date.fromisoformat(self.end) - date.fromisoformat(self.start)).days + 1 != self.days
        ):
            raise ValueError("Clarify daily times or inclusive duration")
        return self


class Content(Input):
    @field_validator("*")
    @classmethod
    def printable(cls, value):
        if isinstance(value, str) and not value.replace("\n", "").isprintable() and value:
            raise ValueError("Invalid characters")
        return value

    notes: Text
    symptoms: Text
    assessment: Text
    treatment: Text
    precautions: Text
    follow_up: Day | None
    medicines: list[Medicine] = Field(max_length=12)

    @model_validator(mode="after")
    def dates(self):
        if self.follow_up:
            date.fromisoformat(self.follow_up)
        return self


class Save(Input):
    visit: UUID
    previous: UUID | None
    content: Content


class Approve(Input):
    visit: UUID
    draft: UUID
    approve: Literal["issue", "release_notes"]


class Version(Input):
    release: UUID


class Revoke(Version):
    reason: Literal["entered_in_error", "treatment_changed", "safety_review"]


class Grant(Version):
    slot: UUID | None = None
    target: UUID
    active: bool = Field(strict=True)


class Snapshot(BaseModel):
    visit: UUID
    draft: UUID
    revision: int
    patient: str
    doctor: str
    clinic: str
    date: datetime
    content: Content
    release: UUID | None
    issued: datetime | None
    status: Literal["draft", "valid", "superseded", "revoked"]
    reason: str | None
    shared_with: list[UUID] = []


def audit(db, user, action, resource=None, target=None):
    db.add(ClinicalEvent(actor=user.id, action=action, resource=resource, target=target))


def deny(db, user):
    audit(db, user, "denied")
    db.commit()
    raise HTTPException(404)


def encounter(db, user, id):
    v = db.scalar(
        select(Appointment)
        .where(scope(user), Appointment.id == id, Appointment.status == "completed")
        .with_for_update()
    )
    if not v:
        deny(db, user)
    return v


def latest(db, visit):
    return db.scalar(
        select(Draft).where(Draft.visit == visit).order_by(Draft.revision.desc()).limit(1)
    )


def state(db, d, r):
    if not r:
        return "draft", None
    revoked = db.get(Withdrawal, r.id)
    if revoked:
        return "revoked", revoked.reason
    if db.scalar(
        select(Draft.id)
        .join(Release)
        .where(Draft.visit == d.visit, Draft.revision > d.revision)
        .limit(1)
    ):
        return "superseded", None
    return "valid", None


def snapshot(db, v, d, r):
    status, reason = state(db, d, r)
    return Snapshot(
        visit=v.id,
        draft=d.id,
        revision=d.revision,
        patient=d.patient,
        doctor=v.doctor_name,
        clinic=v.clinic,
        date=v.starts_at,
        content=d.content,
        release=r.id if r else None,
        issued=r.issued if r else None,
        status=status,
        reason=reason,
    )


@router.get("/records")
def records(db: Database, user: Participant) -> list[Snapshot]:
    rows = (
        select(Appointment, Draft, Release)
        .select_from(Appointment)
        .join(Draft)
        .outerjoin(Release)
        .where(scope(user), Appointment.status == "completed")
        .order_by(Appointment.starts_at.desc(), Draft.revision.desc())
    )
    patient = user.role == Role.patient
    if patient:
        rows = rows.where(Release.id.is_not(None))
    seen = set()
    result = []
    for v, d, r in db.execute(rows):
        if not r and v.id in seen:
            continue
        seen.add(v.id)
        item = snapshot(db, v, d, r)
        if patient and item.status == "valid":
            item.shared_with = list(
                db.scalars(
                    select(Share.target)
                    .join(Appointment, Appointment.id == Share.target)
                    .where(
                        Share.release == r.id,
                        Share.active,
                        Share.slot == Appointment.slot_id,
                        Appointment.status == "confirmed",
                        Appointment.starts_at > utcnow() - timedelta(minutes=30),
                    )
                )
            )
        result.append(item)
        audit(db, user, "read", r.id if r else d.id)
    db.commit()
    return result


@router.post("/draft", status_code=204)
def save(data: Save, db: Database, user: Doctor) -> None:
    v = encounter(db, user, data.visit)
    prior = latest(db, v.id)
    if data.previous != (prior.id if prior else None):
        raise HTTPException(409)
    draft = Draft(
        visit=v.id,
        revision=prior.revision + 1 if prior else 1,
        patient=db.get(User, v.patient_id).name,
        content=data.content.model_dump(),
    )
    db.add(draft)
    db.flush()
    audit(db, user, "save", draft.id, v.id)
    db.commit()


@router.post("/issue", status_code=204)
def issue(data: Approve, db: Database, user: Doctor) -> None:
    v = encounter(db, user, data.visit)
    d = latest(db, v.id)
    if not d or d.id != data.draft or db.scalar(select(Release.id).where(Release.draft == d.id)):
        raise HTTPException(409)
    content = Content.model_validate(d.content)
    if (
        not content.assessment
        or not content.treatment
        or (bool(content.medicines) != (data.approve == "issue"))
    ):
        raise HTTPException(422)
    r = Release(draft=d.id, token=secrets.token_urlsafe(32))
    db.add(r)
    db.flush()
    for i, m in enumerate(content.medicines):
        db.add(
            Schedule(
                release=r.id,
                position=i,
                starts=date.fromisoformat(m.start),
                ends=date.fromisoformat(m.end),
                times_ist=m.times,
            )
        )
    audit(db, user, data.approve, r.id, d.id)
    db.commit()


def owned(db, user, id):
    row = db.execute(
        select(Appointment, Draft, Release)
        .select_from(Appointment)
        .join(Draft)
        .join(Release)
        .where(scope(user), Appointment.status == "completed", Release.id == id)
        .with_for_update(of=Appointment)
    ).first()
    if not row:
        deny(db, user)
    return row


@router.post("/revoke", status_code=204)
def revoke(data: Revoke, db: Database, user: Doctor) -> None:
    v, d, r = owned(db, user, data.release)
    if state(db, d, r)[0] != "valid":
        raise HTTPException(409)
    db.add(Withdrawal(release=r.id, reason=data.reason))
    audit(db, user, "revoke", r.id)
    db.commit()


def eligible_target(v, target):
    return (
        target
        and target.patient_id == v.patient_id
        and target.doctor_id != v.doctor_id
        and target.status == "confirmed"
        and target.starts_at > utcnow() - timedelta(minutes=30)
    )


@router.post("/share", status_code=204)
def share(data: Grant, db: Database, user: Patient) -> None:
    v, d, r = owned(db, user, data.release)
    grant = db.get(Share, (r.id, data.target), with_for_update=True)
    if data.active:
        target = db.get(Appointment, data.target, with_for_update=True)
        if (
            not eligible_target(v, target)
            or target.slot_id != data.slot
            or state(db, d, r)[0] != "valid"
        ):
            deny(db, user)
        if not grant:
            grant = Share(release=r.id, target=data.target)
            db.add(grant)
        grant.slot = target.slot_id
    elif not grant:
        deny(db, user)
    grant.active = data.active
    audit(db, user, "grant" if data.active else "withdraw", r.id, data.target)
    db.commit()


class Target(Input):
    target: UUID


@router.post("/shared")
def shared(data: Target, db: Database, user: Doctor) -> list[Snapshot]:
    target = db.scalar(
        select(Appointment)
        .where(scope(user), Appointment.id == data.target, Appointment.status == "confirmed")
        .with_for_update()
    )
    if not target:
        deny(db, user)
    rows = db.execute(
        select(Appointment, Draft, Release)
        .select_from(Appointment)
        .join(Draft)
        .join(Release)
        .join(Share, Share.release == Release.id)
        .where(
            Share.target == target.id,
            Share.slot == target.slot_id,
            Share.active,
            Appointment.patient_id == target.patient_id,
            Appointment.status == "completed",
        )
        .with_for_update(of=Share)
    )
    result = []
    for v, d, r in rows:
        if eligible_target(v, target) and state(db, d, r)[0] == "valid":
            result.append(snapshot(db, v, d, r))
            audit(db, user, "history_read", r.id, target.id)
    db.commit()
    return result


class Document(Version):
    format: Literal["pdf", "screen"]


@router.post("/document")
def document(data: Document, request: Request, db: Database, user: Participant):
    v, d, r = owned(db, user, data.release)
    item = snapshot(db, v, d, r)
    url = request.app.state.settings.public_origin.rstrip("/") + "/verify#" + r.token
    image = qr(url)
    audit(db, user, data.format, r.id)
    if data.format == "pdf":
        result = Response(
            pdf(item, image),
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=CareNexus.pdf"},
        )
    else:
        result = {"record": item, "url": url, "qr": base64.b64encode(image).decode()}
    db.commit()
    return result


class Check(Input):
    token: str = Field(pattern=r"^[a-zA-Z0-9_-]{43}$")


# One local API process behind the same-origin proxy. Never key on a supplied IP.
window = Lock()
requests_at: list[float] = []


@router.post("/verify")
def verify(data: Check, db: Database) -> dict[str, str]:
    with window:
        now = monotonic()
        requests_at[:] = [t for t in requests_at if now - t < 60]
        if len(requests_at) >= 120:
            raise HTTPException(429)
        requests_at.append(now)
    row = db.execute(
        select(Draft, Release)
        .join(Release)
        .where(Release.token == data.token)
        .options(load_only(Draft.visit, Draft.revision), load_only(Release.id))
    ).first()
    return {"status": state(db, *row)[0] if row else "unknown"}
