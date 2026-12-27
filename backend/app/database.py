import asyncio
from collections.abc import Iterator

from fastapi import Request
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlalchemy.orm import Session

from app.config import Settings


def create_engine(settings: Settings) -> AsyncEngine:
    # Connections are opened lazily so API liveness is independent of PostgreSQL.
    return create_async_engine(
        settings.database_url.get_secret_value(),
        connect_args={"connect_timeout": 2},
        hide_parameters=True,
        pool_pre_ping=True,
        pool_timeout=2,
    )


async def check_database(engine: AsyncEngine) -> None:
    # Bound the entire probe, including pool checkout and a stalled query.
    async with asyncio.timeout(3):
        async with engine.connect() as connection:
            await connection.scalar(text("SELECT 1"))


def get_db(request: Request) -> Iterator[Session]:
    with Session(request.app.state.sync_engine) as db:
        yield db
