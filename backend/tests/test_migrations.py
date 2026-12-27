from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine, inspect

from app.config import Settings


@pytest.mark.integration
def test_baseline_schema(postgres: Settings) -> None:
    """Exercise PostgreSQL DDL in a rolled-back transaction on a disposable database."""
    config = Config(Path(__file__).parents[1] / "alembic.ini")
    engine = create_engine(postgres.database_url.get_secret_value(), hide_parameters=True)
    try:
        with engine.connect() as connection:
            # A pre-existing schema is only inspected. Never downgrade it.
            context = MigrationContext.configure(connection)
            if context.get_current_revision() is not None:
                assert context.get_current_revision() == "0007_limits"
                assert inspect(connection).has_schema("carenexus")
                return

            assert not inspect(connection).has_schema("carenexus")
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
            assert context.get_current_revision() == "0007_limits"
            assert inspect(connection).has_schema("carenexus")
            command.downgrade(config, "base")
            assert context.get_current_revision() is None
            assert not inspect(connection).has_schema("carenexus")
            # SQLAlchemy rolls back the outer transaction at context exit.
    finally:
        engine.dispose()
