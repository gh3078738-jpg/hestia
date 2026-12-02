from __future__ import annotations

from pathlib import Path

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "HÉSTIA API"
    environment: str = "development"
    api_prefix: str = "/api"
    port: int = 4000
    database_url: str = "sqlite:///./hestia.db"
    jwt_secret: SecretStr | None = None
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 480
    frontend_origin: str = "http://localhost:3000"
    super_admin_email: str = "faetec@gmail.com"
    super_admin_name: str = "FAETEC"
    super_admin_initial_password: SecretStr | None = None
    auto_seed_demo: bool = True

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_prisma_sqlite_url(cls, value: object) -> object:
        # A URL file:./hestia.db was used by the previous Prisma backend.
        if isinstance(value, str) and value.startswith("file:"):
            path = value.removeprefix("file:")
            return f"sqlite:///{path}"
        return value

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origin.split(",") if origin.strip()]

    def require_jwt_secret(self) -> str:
        secret = self.jwt_secret.get_secret_value() if self.jwt_secret else ""
        if len(secret) < 32:
            raise RuntimeError("JWT_SECRET precisa ter pelo menos 32 caracteres; configure-o no ambiente.")
        return secret


settings = Settings()
