import json
import logging
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse, Response

logger = logging.getLogger("carenexus.http")
logger.setLevel(logging.INFO)
logger.addHandler(logging.StreamHandler())
logger.propagate = False


def install_http_handlers(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            {"error": "request_failed"}, status_code=exc.status_code, headers=exc.headers
        )

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse({"error": "invalid_request"}, status_code=422)

    @app.middleware("http")
    async def handle_request(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        settings = request.app.state.settings
        if settings.production and request.url.path in {
            "/docs",
            "/docs/oauth2-redirect",
            "/openapi.json",
            "/redoc",
        }:
            return Response(status_code=404)
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            origin = request.headers.get("origin")
            if (origin is not None and origin != settings.public_origin) or request.headers.get(
                "sec-fetch-site", "same-origin"
            ) != "same-origin":
                return Response(status_code=403)
        try:
            response = await call_next(request)
        except Exception:
            # Do not forward exceptions containing driver details to Uvicorn or clients.
            response = JSONResponse({"error": "internal_error"}, status_code=500)

        # Use the registered template only. Raw URLs, bodies and headers may be sensitive.
        route = getattr(request.scope.get("route"), "path", "unmatched")
        logger.info(
            json.dumps({"event": "http_request", "route": route, "status": response.status_code})
        )
        response.headers["Cache-Control"] = "no-store"
        return response
