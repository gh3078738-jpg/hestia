from __future__ import annotations

from contextlib import asynccontextmanager

from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import BACKEND_DIR, settings
from app.database import engine
from app.bootstrap import initialize_system
from app.routers import auth, modules
from app.routers import administrators


def apply_migrations() -> None:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    config.set_main_option("sqlalchemy.url", settings.database_url.replace("%", "%%"))
    command.upgrade(config, "head")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Creates hestia.db and applies versioned schema on the first local startup.
    apply_migrations()
    initialize_system()
    yield
    engine.dispose()


app = FastAPI(title=settings.app_name, version="0.2.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get(f"{settings.api_prefix}/health", tags=["health"])
def health() -> dict[str, object]:
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"ok": True, "service": "hestia-api", "database": "ok"}


app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(administrators.router, prefix=settings.api_prefix)
app.include_router(modules.router, prefix=settings.api_prefix)
