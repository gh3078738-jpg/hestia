from __future__ import annotations

import os
import tempfile
from pathlib import Path

TEST_DB = Path(tempfile.gettempdir()) / "hestia-fastapi-tests.db"
TEST_DB.unlink(missing_ok=True)
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["JWT_SECRET"] = "test-only-secret-for-hestia-backend-2026-abcdefgh"
os.environ["FRONTEND_ORIGIN"] = "http://testserver"
os.environ["AUTO_SEED_DEMO"] = "false"

from fastapi.testclient import TestClient
from sqlalchemy import delete
import pytest

from app.database import Base, engine
from app.main import app


def clear_tables() -> None:
    with engine.begin() as connection:
        for table in reversed(Base.metadata.sorted_tables):
            connection.execute(delete(table))


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        clear_tables()
        yield test_client
