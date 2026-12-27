"""Use the same validated database configuration as the API."""

from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.pool import NullPool

from app.config import Settings


def run_migrations() -> None:
    if context.is_offline_mode():
        context.configure(dialect_name="postgresql", literal_binds=True)
        with context.begin_transaction():
            context.run_migrations()
        return

    # A caller can own the transaction, e.g. to roll back a disposable migration test.
    if connection := context.config.attributes.get("connection"):
        context.configure(connection=connection)
        with context.begin_transaction():
            context.run_migrations()
        return

    engine = create_engine(
        Settings().database_url.get_secret_value(),
        connect_args={"connect_timeout": 3},
        hide_parameters=True,
        poolclass=NullPool,
    )
    try:
        with engine.connect() as connection:
            context.configure(connection=connection)
            with context.begin_transaction():
                context.run_migrations()
    except SQLAlchemyError:
        # Connection and driver exception text can contain infrastructure details.
        raise SystemExit(
            "Migration failed. Check database availability and schema state."
        ) from None
    finally:
        engine.dispose()


run_migrations()
