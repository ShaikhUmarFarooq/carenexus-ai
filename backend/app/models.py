from datetime import UTC, date, datetime
from enum import StrEnum
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    MetaData,
    String,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def utcnow() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    metadata = MetaData(schema="carenexus")


class Role(StrEnum):
    patient = "patient"
    doctor = "doctor"
    admin = "admin"


class User(Base):
    __tablename__ = "users"
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(512))
    role: Mapped[Role] = mapped_column(
        Enum(Role, name="user_role", native_enum=False, create_constraint=True)
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (
        CheckConstraint(
            "review IN ('pending','approved','rejected','suspended') "
            "AND verified = (review='approved')",
            name="review_state",
        ),
        CheckConstraint("fee BETWEEN 0 AND 1000000", name="fee_range"),
        CheckConstraint("email = lower(trim(email))", name="canonical_email"),
        CheckConstraint("NOT verified OR role = 'doctor'", name="doctor_only"),
    )
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    specialty: Mapped[str | None] = mapped_column(String(100))
    qualifications: Mapped[str | None] = mapped_column(String(250))
    location: Mapped[str | None] = mapped_column(String(200))
    fee: Mapped[int | None] = mapped_column(Integer)
    address: Mapped[str | None] = mapped_column(String(200))
    listing: Mapped[UUID | None] = mapped_column(unique=True)
    clinic: Mapped[str | None] = mapped_column(String(150))
    registration: Mapped[str | None] = mapped_column(String(80))
    review: Mapped[str] = mapped_column(String(16), server_default="pending")
    revision: Mapped[int] = mapped_column(Integer, server_default="1")


class Audit(Base):
    __tablename__ = "audit_events"
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    actor: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    subject: Mapped[UUID] = mapped_column(ForeignKey("users.id"), index=True)
    action: Mapped[str] = mapped_column(String(32))
    reason: Mapped[str] = mapped_column(String(48))
    revision: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Session(Base):
    __tablename__ = "sessions"
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    issued_role: Mapped[Role] = mapped_column(
        Enum(Role, name="issued_role", native_enum=False, create_constraint=True)
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (CheckConstraint("expires_at > created_at", name="positive_lifetime"),)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class Consent(Base):
    __tablename__ = "consents"
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    patient_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    doctor_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    __table_args__ = (UniqueConstraint("patient_id", "doctor_id"),)


class Slot(Base):
    __tablename__ = "slots"
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    doctor_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    published: Mapped[bool] = mapped_column(Boolean, server_default="false")
    duration: Mapped[int] = mapped_column(Integer, default=30)
    __table_args__ = (
        UniqueConstraint("doctor_id", "starts_at"),
        CheckConstraint(
            "duration=30 AND extract(minute from starts_at AT TIME ZONE 'UTC') IN (0,30) "
            "AND extract(second from starts_at AT TIME ZONE 'UTC')=0",
            name="slot_grid",
        ),
    )


class Appointment(Base):
    __tablename__ = "appointments"
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    slot_id: Mapped[UUID | None] = mapped_column(ForeignKey("slots.id", ondelete="SET NULL"))
    patient_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), index=True)
    doctor_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), index=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fee: Mapped[int]
    doctor_name: Mapped[str] = mapped_column(String(120))
    clinic: Mapped[str] = mapped_column(String(150))
    address: Mapped[str] = mapped_column(String(420))
    status: Mapped[str] = mapped_column(String(20), default="confirmed")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (
        CheckConstraint("status IN ('confirmed','completed','cancelled','no_show')"),
        CheckConstraint("status <> 'confirmed' OR slot_id IS NOT NULL"),
        CheckConstraint("fee BETWEEN 0 AND 1000000 AND doctor_id <> patient_id"),
        Index("uq_active_slot", "slot_id", unique=True, postgresql_where=status == "confirmed"),
        Index(
            "uq_patient_time",
            "patient_id",
            "starts_at",
            unique=True,
            postgresql_where=status == "confirmed",
        ),
        Index(
            "uq_doctor_time",
            "doctor_id",
            "starts_at",
            unique=True,
            postgresql_where=status == "confirmed",
        ),
    )


class Review(Base):
    __tablename__ = "reviews"
    appointment_id: Mapped[UUID] = mapped_column(ForeignKey("appointments.id"), primary_key=True)
    rating: Mapped[int]
    feedback: Mapped[str] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (CheckConstraint("rating BETWEEN 1 AND 5"),)


class Draft(Base):
    __tablename__ = "clinical_drafts"
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    visit: Mapped[UUID] = mapped_column(ForeignKey("appointments.id"), index=True)
    revision: Mapped[int]
    patient: Mapped[str]
    content: Mapped[dict] = mapped_column(JSONB)
    __table_args__ = (UniqueConstraint("visit", "revision"),)


class Release(Base):
    __tablename__ = "releases"
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    draft: Mapped[UUID] = mapped_column(ForeignKey("clinical_drafts.id"), unique=True)
    token: Mapped[str] = mapped_column(unique=True)
    issued: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Schedule(Base):
    __tablename__ = "medication_schedules"
    release: Mapped[UUID] = mapped_column(ForeignKey("releases.id"), primary_key=True)
    position: Mapped[int] = mapped_column(primary_key=True)
    starts: Mapped[date]
    ends: Mapped[date]
    times_ist: Mapped[list] = mapped_column(JSONB)


class Withdrawal(Base):
    __tablename__ = "revocations"
    release: Mapped[UUID] = mapped_column(ForeignKey("releases.id"), primary_key=True)
    reason: Mapped[str]


class Share(Base):
    __tablename__ = "record_shares"
    release: Mapped[UUID] = mapped_column(ForeignKey("releases.id"), primary_key=True)
    target: Mapped[UUID] = mapped_column(ForeignKey("appointments.id"), primary_key=True)
    slot: Mapped[UUID]
    active: Mapped[bool]


class ClinicalEvent(Base):
    __tablename__ = "clinical_events"
    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    actor: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str]
    resource: Mapped[UUID | None]
    target: Mapped[UUID | None]
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class ReminderSettings(Base):
    __tablename__ = "reminder_settings"
    patient: Mapped[UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    consent: Mapped[bool]
    enabled: Mapped[bool]
    changed: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Dose(Base):
    __tablename__ = "doses"
    id: Mapped[UUID] = mapped_column(primary_key=True)
    release: Mapped[UUID]
    position: Mapped[int]
    due: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    report: Mapped[str | None]
    reported: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancelled: Mapped[bool]
    outcome: Mapped[str | None]
    __table_args__ = (
        ForeignKeyConstraint(
            ["release", "position"],
            ["medication_schedules.release", "medication_schedules.position"],
        ),
        UniqueConstraint("release", "position", "due"),
    )


class Notice(Base):
    __tablename__ = "notices"
    dose: Mapped[UUID] = mapped_column(ForeignKey("doses.id"), primary_key=True)
    delivered: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    seen: Mapped[bool] = mapped_column(server_default="false")


class AuthWindow(Base):
    __tablename__ = "auth_windows"
    bucket: Mapped[str] = mapped_column(String(64), primary_key=True)
    expires: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    attempts: Mapped[int]
