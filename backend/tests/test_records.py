"""Exercise the schedule contract independently from the cross-role database test."""

import pytest
from pydantic import ValidationError

from app.api.records import Medicine


@pytest.mark.parametrize(
    "change",
    [
        {"start": "2030-02-30"},
        {"days": 0},
        {"days": True},
        {"frequency": "2"},
        {"times": ["06:00", "24:00"]},
        {"times": ["06:00", "06:00"]},
        {"times": ["06:00", "18:00"], "frequency": 1},
        {"instructions": "  "},
        {"end": "2030-01-01"},
        {"times": ["as needed"]},
    ],
)
def test_require_explicit_daily_schedule(change):
    data = dict(
        name="Demo",
        strength="Synthetic",
        dosage="Example",
        route="Sample route",
        instructions="Synthetic",
        frequency=2,
        times=["06:00", "18:00"],
        start="2030-01-01",
        end="2030-01-02",
        days=2,
    )
    assert Medicine.model_validate(data).model_dump() == data
    with pytest.raises(ValidationError):
        Medicine.model_validate({**data, **change})
