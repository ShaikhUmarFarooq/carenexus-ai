"""Patient tracking and the single operation delegated to the reminder worker."""

from datetime import datetime, timedelta
from secrets import compare_digest
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import aliased, load_only

from app.api.portal import Input, Patient
from app.api.records import audit, deny, state
from app.models import (
    Appointment,
    Dose,
    Draft,
    Notice,
    Release,
    ReminderSettings,
    Role,
    Schedule,
    User,
    Withdrawal,
    utcnow,
)
from app.security import Database, purge_expired

router = APIRouter(prefix="/portal", tags=["medication"])
internal = APIRouter()
IST = ZoneInfo("Asia/Kolkata")


def valid_release():
    newer = aliased(Draft)
    return (
        ~select(Withdrawal.release).where(Withdrawal.release == Release.id).exists(),
        ~select(newer.id)
        .join(Release, Release.draft == newer.id)
        .where(newer.visit == Draft.visit, newer.revision > Draft.revision)
        .correlate(Draft)
        .exists(),
    )


def patient_records(user):
    if user.role != Role.patient or not user.active:
        raise HTTPException(403)
    return (
        select(Appointment, Draft, Release)
        .select_from(Appointment)
        .join(Draft)
        .join(Release)
        .where(Appointment.patient_id == user.id, Appointment.status == "completed")
    )


def active_sources(db, user):
    return [
        (r.id, v.doctor_name, v.starts_at, d.content)
        for v, d, r in db.execute(
            patient_records(user).where(*valid_release()).order_by(Release.issued.desc())
        )
        if d.content["medicines"]
    ]


class Entry(BaseModel):
    id: UUID
    due: datetime
    name: str
    strength: str
    route: str
    instructions: str
    dose: str
    release: UUID
    report: str | None
    cancelled: bool
    valid: bool
    notified: bool
    seen: bool


class Overview(BaseModel):
    consent: bool
    enabled: bool
    now: datetime
    items: list[Entry]


def overview(db, user):
    settings = db.get(ReminderSettings, user.id)
    now = utcnow()
    today = now.astimezone(IST).replace(hour=0, minute=0, second=0, microsecond=0)
    items = []
    query = (
        patient_records(user)
        .add_columns(Dose, Notice)
        .join(Dose, Dose.release == Release.id)
        .outerjoin(Notice, Notice.dose == Dose.id)
        .where(
            (Dose.due.between(today - timedelta(days=30), today + timedelta(days=14)))
            | (Dose.report.is_not(None))
            | (Notice.seen.is_(False))
        )
        .order_by(Dose.due)
    )
    validity = {}
    for _v, d, r, job, notice in db.execute(query):
        if r.id not in validity:
            validity[r.id] = state(db, d, r)[0] == "valid"
        valid = validity[r.id]
        if not valid and not job.report:
            continue
        m = d.content["medicines"][job.position]
        items.append(
            Entry(
                id=job.id,
                due=job.due,
                name=m["name"],
                dose=m["dosage"],
                strength=m["strength"],
                route=m["route"],
                instructions=m["instructions"],
                release=r.id,
                report=job.report,
                cancelled=job.cancelled,
                valid=valid,
                notified=valid and notice is not None,
                seen=bool(notice and notice.seen),
            )
        )
    return Overview(
        consent=bool(settings and settings.consent),
        enabled=bool(settings and settings.enabled),
        now=now,
        items=items,
    )


@router.get("/medications")
def medications(db: Database, user: Patient) -> Overview:
    result = overview(db, user)
    audit(db, user, "checklist_read")
    db.commit()
    return result


class Preferences(Input):
    consent: bool = Field(strict=True)
    enabled: bool = Field(strict=True)


@router.post("/preferences", status_code=204)
def preferences(data: Preferences, db: Database, user: Patient) -> None:
    if data.enabled and not data.consent:
        raise HTTPException(422)
    db.merge(ReminderSettings(patient=user.id, changed=utcnow(), **data.model_dump()))
    audit(db, user, "opt_in" if data.enabled else "pause" if data.consent else "opt_out")
    db.commit()


class Change(Input):
    id: UUID
    action: Literal["taken", "skipped", "missed", "cancel", "read"]


@router.post("/dose", status_code=204)
def change(data: Change, db: Database, user: Patient) -> None:
    row = db.execute(
        patient_records(user)
        .add_columns(Dose)
        .join(Dose, Dose.release == Release.id)
        .where(Dose.id == data.id)
        .with_for_update(of=[Appointment, Dose])
    ).first()
    if not row:
        deny(db, user)
    _, d, r, job = row
    now = utcnow()
    if state(db, d, r)[0] != "valid":
        raise HTTPException(409)
    if data.action == "read":
        notice = db.get(Notice, job.id)
        if not notice:
            deny(db, user)
        notice.seen = True
    elif data.action == "cancel":
        if job.outcome or job.cancelled:
            raise HTTPException(409)
        job.cancelled = True
    else:
        if job.report or job.due > now:
            raise HTTPException(409)
        job.report = data.action
        job.reported = now
    audit(
        db, user, "report" if data.action in ("taken", "skipped", "missed") else data.action, job.id
    )
    db.commit()


def eligible(db, job, visit, draft, release, patient, doctor, now):
    pref = db.get(ReminderSettings, patient.id, populate_existing=True)
    schedule = db.get(Schedule, (job.release, job.position))
    local = job.due.astimezone(IST)
    return (
        patient.active
        and patient.role == Role.patient
        and doctor.active
        and doctor.role == Role.doctor
        and doctor.verified
        and doctor.review == "approved"
        and visit.status == "completed"
        and not job.cancelled
        and not job.report
        and pref
        and pref.consent
        and pref.enabled
        and pref.changed <= job.due
        and release.issued <= job.due
        and now - timedelta(minutes=30) < job.due <= now
        and schedule
        and schedule.starts <= local.date() <= schedule.ends
        and local.strftime("%H:%M") in schedule.times_ist
        and state(db, draft, release)[0] == "valid"
    )


def dispatch(db, clock=utcnow):
    # All interactive changes lock the actor or encounter. Skip busy rows, then
    # recheck in a new READ COMMITTED statement before the atomic inbox insert.
    doctor = aliased(User)
    rows = db.execute(
        select(Dose, Appointment, Draft, Release, User, doctor)
        .select_from(Dose)
        .join(Release, Release.id == Dose.release)
        .join(Draft, Draft.id == Release.draft)
        .join(Appointment, Appointment.id == Draft.visit)
        .join(User, User.id == Appointment.patient_id)
        .join(doctor, doctor.id == Appointment.doctor_id)
        .options(
            load_only(User.active, User.role),
            load_only(doctor.role, doctor.active, doctor.review, doctor.verified),
            load_only(Draft.visit, Draft.revision),
            load_only(Appointment.status),
            load_only(Release.issued),
        )
        .where(Dose.outcome.is_(None), Dose.due <= clock())
        .order_by(Dose.due)
        .limit(64)
        .with_for_update(skip_locked=True)
    ).all()
    for row in rows:
        job, visit, d, r, patient, provider = row
        allowed = eligible(db, *row, clock())
        if allowed and eligible(db, *row, clock()):
            db.add(Notice(dose=job.id, delivered=clock()))
            job.outcome = "delivered"
        else:
            job.outcome = "suppressed"
        audit(db, patient, "worker_" + job.outcome, job.id)
    db.commit()


@internal.post("/internal/tick", status_code=204, include_in_schema=False)
def tick(request: Request, db: Database) -> None:
    token = request.app.state.settings.worker_token
    expected = token.get_secret_value() if token else ""
    supplied = request.headers.get("authorization", "")
    if (
        len(expected) < 40
        or not supplied.isascii()
        or not compare_digest(supplied, "Bearer " + expected)
        or request.cookies
    ):
        raise HTTPException(403)
    purge_expired(db)
    dispatch(db, utcnow)
