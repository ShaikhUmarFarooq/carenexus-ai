"""Isolated browser suite only. Advance encounter time after a real future booking."""

import os
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy.engine import make_url

from app.api import adherence, visits
from app.main import app
from app.models import utcnow

if make_url(os.environ["DATABASE_URL"]).database != "portal_test":
    raise RuntimeError("Disposable portal database required")

clock = Path(os.environ["PORTAL_CLOCK"])


def encounter_time():
    return utcnow() + timedelta(days=4 if clock.exists() else 0)


visits.utcnow = encounter_time
__all__ = ["app"]


def dose_time():
    if clock.exists() and clock.read_text() == "dose":
        return datetime(2030, 1, 1, 2, 31, tzinfo=UTC)
    return utcnow()


adherence.utcnow = dose_time
