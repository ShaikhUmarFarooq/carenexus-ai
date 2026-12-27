import re
from urllib.parse import urlsplit

from pydantic import SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", hide_input_in_errors=True
    )

    database_url: SecretStr
    production: bool = False
    cookie_secure: bool = True
    public_origin: str = "http://127.0.0.1:3000"
    worker_token: SecretStr | None = None
    llm_endpoint: SecretStr | None = None
    llm_model: str = ""
    llm_key: SecretStr | None = None

    @field_validator("database_url")
    @classmethod
    def postgres_only(cls, value: SecretStr) -> SecretStr:
        try:
            url = make_url(value.get_secret_value())
        except (ValueError, ArgumentError):
            raise ValueError("Invalid database configuration") from None
        if url.drivername != "postgresql+psycopg" or not url.host or not url.database:
            raise ValueError("Expected a postgresql+psycopg URL with host and database")
        return value

    @model_validator(mode="after")
    def deployment(self):
        url = urlsplit(self.public_origin)
        if not (
            url.scheme in ("https", "http")
            and url.hostname
            and self.public_origin == f"{url.scheme}://{url.netloc}"
            and re.fullmatch(r"[a-zA-Z0-9.-]+(:[0-9]{1,5})?", url.netloc)
            and (url.port is None or url.port > 0)
        ):
            raise ValueError("Expected a bare public origin")
        if self.production:
            if (
                url.scheme != "https"
                or not self.cookie_secure
                or url.hostname in {"localhost", "127.0.0.1", "0.0.0.0"}
            ):
                raise ValueError("Production requires HTTPS and Secure cookies")
            token = self.worker_token.get_secret_value() if self.worker_token else ""
            if len(token) < 40 or not token.isascii():
                raise ValueError("Production requires a dedicated worker token")
            if (
                self.llm_endpoint
                and self.llm_endpoint.get_secret_value()
                and not (
                    self.llm_endpoint.get_secret_value().startswith("https://") and self.llm_model
                )
            ):
                raise ValueError("Production model routing requires HTTPS and a model")
        return self
