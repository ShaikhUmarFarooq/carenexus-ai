from typing import Literal

from fastapi import APIRouter, Request, Response, status
from psycopg import Error as PsycopgError
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from app.database import check_database

router = APIRouter(prefix="/health", tags=["health"])


class Liveness(BaseModel):
    status: Literal["live"]


class Readiness(BaseModel):
    status: Literal["ready", "unavailable"]


@router.get("/live")
async def live() -> Liveness:
    return Liveness(status="live")


@router.get("/ready", responses={503: {"model": Readiness}})
async def ready(request: Request, response: Response) -> Readiness:
    try:
        await check_database(request.app.state.engine)
    except (SQLAlchemyError, PsycopgError, OSError):
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return Readiness(status="unavailable")
    return Readiness(status="ready")
