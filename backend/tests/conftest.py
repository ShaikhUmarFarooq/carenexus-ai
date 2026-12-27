import os

import pytest

from app.config import Settings


@pytest.fixture
def postgres() -> Settings:
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Set TEST_DATABASE_URL to run on a disposable PostgreSQL database")
    return Settings(database_url=url, _env_file=None)
