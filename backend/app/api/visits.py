"""Directory projections, transactional patient bookings and scoped encounters."""

from datetime import datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.api.portal import Input, Patient, occupied, record
from app.models import Appointment, Review, Role, Share, Slot, User, utcnow
from app.security import Database, require

router = APIRouter(prefix="/portal", tags=["scheduling"])
Participant = Annotated[User, Depends(require(Role.doctor, Role.patient))]


class Time(BaseModel):
    id: UUID
    starts_at: datetime


class Listing(BaseModel):
    listing: UUID
    name: str
    specialty: str
    qualifications: str
    clinic: str
    location: str
    address: str
    fee: int
    rating: float | None
    reviews: int
    slots: list[Time]


def eligible():
    return (
        User.role == Role.doctor,
        User.verified,
        User.active,
        User.review == "approved",
        User.listing.is_not(None),
    )


@router.get("/directory")
def directory(db: Database) -> list[Listing]:
    ratings = (
        select(
            Appointment.doctor_id,
            func.avg(Review.rating).label("average"),
            func.count(Review.rating).label("total"),
        )
        .join(Review)
        .group_by(Appointment.doctor_id)
        .subquery()
    )
    # One snapshot. Select only public fields and never send review text or account IDs.
    rows = db.execute(
        select(
            User.listing,
            User.name,
            User.specialty,
            User.qualifications,
            User.clinic,
            User.location,
            User.address,
            User.fee,
            ratings.c.average,
            ratings.c.total,
            Slot.id,
            Slot.starts_at,
        )
        .outerjoin(ratings, ratings.c.doctor_id == User.id)
        .outerjoin(
            Slot,
            (Slot.doctor_id == User.id)
            & Slot.published
            & (Slot.starts_at > func.now())
            & ~occupied(),
        )
        .where(*eligible())
        .order_by(User.name, Slot.starts_at)
    )
    result = {}
    for row in rows:
        if row.listing not in result:
            result[row.listing] = Listing(
                listing=row.listing,
                name=row.name,
                specialty=row.specialty,
                qualifications=row.qualifications,
                clinic=row.clinic,
                location=row.location,
                address=row.address or "",
                fee=row.fee,
                reviews=row.total or 0,
                rating=round(float(row.average), 1) if row.total else None,
                slots=[],
            )
        if row.id:
            result[row.listing].slots.append(Time(id=row.id, starts_at=row.starts_at))
    return list(result.values())


class Booking(Input):
    listing: UUID
    slot: UUID
    fee: int = Field(strict=True, ge=0, le=1000000)
    move: UUID | None = None
    previous: UUID | None = None


class Receipt(BaseModel):
    reference: UUID


def commit(db: Database, user: User, action: str) -> None:
    try:
        record(db, user, user, "appointment", action)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409) from None


@router.post("/book", status_code=201)
def book(data: Booking, db: Database, user: Patient) -> Receipt:
    # Auth locks patient first. Serialize with publication, suspension and profile edits.
    doctor = db.scalar(
        select(User).where(User.listing == data.listing, *eligible()).with_for_update()
    )
    if not doctor or doctor.fee != data.fee:
        raise HTTPException(409)
    slot = db.scalar(
        select(Slot)
        .where(
            Slot.id == data.slot,
            Slot.doctor_id == doctor.id,
            Slot.published,
            Slot.starts_at > func.clock_timestamp(),
            ~occupied(),
        )
        .with_for_update()
    )
    if not slot:
        raise HTTPException(409)
    if data.move:
        visit = db.scalar(
            select(Appointment)
            .where(
                Appointment.id == data.move,
                Appointment.patient_id == user.id,
                Appointment.doctor_id == doctor.id,
            )
            .with_for_update()
        )
        if not visit:
            raise HTTPException(404)
        if (
            visit.status != "confirmed"
            or visit.starts_at <= utcnow()
            or visit.slot_id != data.previous
            or visit.fee != data.fee
        ):
            raise HTTPException(409)
    else:
        if data.previous:
            raise HTTPException(422)
        visit = Appointment(
            doctor_id=doctor.id,
            patient_id=user.id,
            fee=doctor.fee,
            clinic=doctor.clinic,
            doctor_name=doctor.name,
            address=", ".join(filter(None, [doctor.address, doctor.location])),
        )
        db.add(visit)
    if data.move:
        # Never restore an earlier history grant by moving back to the original time.
        for grant in db.scalars(
            select(Share).where(Share.target == visit.id, Share.active).with_for_update()
        ):
            grant.active = False
    visit.slot_id = slot.id
    visit.starts_at = slot.starts_at
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409) from None
    result = Receipt(reference=visit.id)
    commit(db, user, "rescheduled" if data.move else "booked")
    return result


class Visit(BaseModel):
    reference: UUID
    listing: UUID | None
    slot: UUID | None
    doctor: str
    patient: str | None
    starts_at: datetime
    fee: int
    clinic: str
    address: str
    status: str
    rating: int | None
    actions: list[str]


def scope(user: User):
    if user.role == Role.patient:
        return Appointment.patient_id == user.id
    if not user.verified or user.review != "approved":
        raise HTTPException(403)
    return Appointment.doctor_id == user.id


def actions(visit: Appointment, role: Role, now: datetime) -> list[str]:
    if visit.status != "confirmed":
        return []
    if now < visit.starts_at:
        return ["cancel", "move"] if role == Role.patient else ["cancel"]
    if role == Role.patient:
        return []
    return (
        ["complete", "no_show"] if now >= visit.starts_at + timedelta(minutes=30) else ["complete"]
    )


@router.get("/visits")
def visits(db: Database, user: Participant) -> list[Visit]:
    patient = user.role == Role.patient
    related = Appointment.doctor_id if patient else Appointment.patient_id
    other = User.listing if patient else User.name
    rows = db.execute(
        select(Appointment, other, Review.rating)
        .join(User, User.id == related)
        .outerjoin(Review)
        .where(scope(user))
        .order_by(Appointment.starts_at)
    )
    now = utcnow()
    return [
        Visit(
            reference=v.id,
            listing=name if patient else None,
            slot=v.slot_id,
            doctor=v.doctor_name,
            patient=None if patient or v.status == "cancelled" else name,
            starts_at=v.starts_at,
            fee=v.fee,
            clinic=v.clinic,
            address=v.address,
            status=v.status,
            rating=rating if patient else None,
            actions=actions(v, user.role, now),
        )
        for v, name, rating in rows
    ]


class Change(Input):
    reference: UUID
    slot: UUID
    action: Literal["cancel", "complete", "no_show"]


@router.post("/transition", status_code=204)
def transition(data: Change, db: Database, user: Participant) -> None:
    visit = db.scalar(
        select(Appointment).where(scope(user), Appointment.id == data.reference).with_for_update()
    )
    if not visit:
        raise HTTPException(404)
    if data.slot != visit.slot_id or data.action not in actions(visit, user.role, utcnow()):
        raise HTTPException(409)
    visit.status = {"cancel": "cancelled", "complete": "completed", "no_show": "no_show"}[
        data.action
    ]
    commit(db, user, visit.status)


class Feedback(Input):
    reference: UUID
    rating: int = Field(strict=True, ge=1, le=5)
    feedback: str = Field(default="", max_length=300)


@router.post("/review", status_code=204)
def review(data: Feedback, db: Database, user: Patient) -> None:
    visit = db.scalar(
        select(Appointment)
        .where(Appointment.patient_id == user.id, Appointment.id == data.reference)
        .with_for_update()
    )
    if not visit:
        raise HTTPException(404)
    if visit.status != "completed" or db.get(Review, visit.id):
        raise HTTPException(409)
    db.add(Review(appointment_id=visit.id, rating=data.rating, feedback=data.feedback))
    commit(db, user, "reviewed")
