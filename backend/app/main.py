from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import create_engine as create_sync_engine
from sqlalchemy.pool import NullPool

from app.api import adherence, assistant, auth, health, portal, records, visits
from app.config import Settings
from app.database import create_engine
from app.http import install_http_handlers


def create_app(settings: Settings | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        application.state.settings = settings or Settings()
        engine = create_engine(application.state.settings)
        application.state.engine = engine
        application.state.sync_engine = create_sync_engine(
            application.state.settings.database_url.get_secret_value(),
            pool_pre_ping=True,
            connect_args={"connect_timeout": 3},
            poolclass=NullPool,
            hide_parameters=True,
        )
        try:
            yield
        finally:
            await engine.dispose()
            application.state.sync_engine.dispose()

    application = FastAPI(title="CareNexus AI", version="0.1.0", lifespan=lifespan)
    install_http_handlers(application)
    application.include_router(health.router, prefix="/api/v1")
    application.include_router(auth.router, prefix="/api/v1")
    application.include_router(portal.router, prefix="/api/v1")
    application.include_router(visits.router, prefix="/api/v1")
    application.include_router(records.router, prefix="/api/v1")
    application.include_router(adherence.router, prefix="/api/v1")
    application.include_router(adherence.internal)
    application.include_router(assistant.router, prefix="/api/v1")
    return application


app = create_app()
