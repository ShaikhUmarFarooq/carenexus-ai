import json
import logging

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.http import logger
from app.main import create_app

UNREACHABLE = Settings(
    database_url="postgresql+psycopg://test:synthetic-marker@127.0.0.1:1/unreachable",
    _env_file=None,
)


def test_liveness_survives_failed_database_probe() -> None:
    with TestClient(create_app(UNREACHABLE)) as client:
        unavailable = client.get("/api/v1/health/ready")
        assert unavailable.status_code == 503
        assert unavailable.json() == {"status": "unavailable"}
        assert unavailable.headers["cache-control"] == "no-store"

        live = client.get("/api/v1/health/live")
        assert live.status_code == 200
        assert live.json() == {"status": "live"}
        assert live.headers["cache-control"] == "no-store"


@pytest.mark.integration
def test_ready_with_postgres(postgres: Settings) -> None:
    with TestClient(create_app(postgres)) as client:
        response = client.get("/api/v1/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}
    assert response.headers["cache-control"] == "no-store"


def test_request_logs_exclude_sensitive_inputs(caplog: pytest.LogCaptureFixture) -> None:
    logger.addHandler(caplog.handler)
    try:
        with TestClient(create_app(UNREACHABLE)) as client:
            response = client.get(
                "/api/v1/health/ready?code=private-code",
                headers={"Authorization": "Bearer private-token"},
            )
            missing = client.get("/private-url")
    finally:
        logger.removeHandler(caplog.handler)

    assert response.status_code == 503
    assert missing.status_code == 404
    records = [json.loads(r.message) for r in caplog.records if r.name == logger.name]
    assert records == [
        {"event": "http_request", "route": "/health/ready", "status": 503},
        {"event": "http_request", "route": "unmatched", "status": 404},
    ]
    for secret in ("synthetic-marker", "private-token", "private-url", "private-code"):
        assert secret not in response.text + missing.text + json.dumps(records)


def test_errors_are_sanitized(caplog: pytest.LogCaptureFixture) -> None:
    app = create_app(UNREACHABLE)

    @app.get("/test-errors/{number}")
    async def example(number: int) -> None:
        raise RuntimeError("sensitive-detail")

    with caplog.at_level(logging.ERROR), TestClient(app) as client:
        invalid = client.get("/test-errors/private-value")
        failure = client.get("/test-errors/1")
    assert invalid.status_code == 422
    assert invalid.json() == {"error": "invalid_request"}
    assert failure.status_code == 500
    assert failure.json() == {"error": "internal_error"}
    assert "sensitive-detail" not in caplog.text


@pytest.mark.parametrize(
    "url", ["sqlite:///private-db", "not-a-private-url", "postgresql+psycopg://private-host"]
)
def test_reject_invalid_database_config_without_echoing_it(url: str) -> None:
    with pytest.raises(ValidationError) as error:
        Settings(database_url=url, _env_file=None)
    assert url not in str(error.value)
    assert "synthetic-marker" not in repr(UNREACHABLE)


def test_production_controls():
    from secrets import token_hex

    config = dict(
        database_url=UNREACHABLE.database_url,
        production=True,
        public_origin="https://preview.example.test",
        worker_token=token_hex(32),
    )
    for bad in (
        dict(cookie_secure=False),
        dict(public_origin="http://example.test"),
        dict(public_origin="https://example.test/path"),
        dict(worker_token=None),
    ):
        with pytest.raises(ValidationError):
            Settings(**{**config, **bad}, _env_file=None)
    with TestClient(
        create_app(Settings(**config, _env_file=None)), base_url=config["public_origin"]
    ) as client:
        for route in ("docs", "redoc", "openapi.json"):
            assert client.get("/" + route).status_code == 404
        assert client.get("/api/v1/health/live").status_code == 200
        cookie = client.get("/api/v1/auth/csrf").headers["set-cookie"]
        for marker in ("Secure", "HttpOnly", "SameSite=strict", "__Host-"):
            assert marker in cookie
