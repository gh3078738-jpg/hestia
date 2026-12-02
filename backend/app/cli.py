from __future__ import annotations

import argparse
import sqlite3
from datetime import datetime
from pathlib import Path

from app.config import BACKEND_DIR, settings
from app.main import apply_migrations
from app.bootstrap import initialize_system


def bootstrap() -> int:
    apply_migrations()
    initialize_system()
    print(f"Bootstrap concluído. Administrador principal: {settings.super_admin_email}")
    if settings.super_admin_initial_password is None:
        print("Senha inicial padrão detectada: altere-a assim que possível e configure outra senha inicial no ambiente para instalações novas.")
    return 0


def backup_database() -> int:
    """Create a consistent SQLite backup using sqlite3's online backup API."""
    if not settings.database_url.startswith("sqlite:///"):
        print("O comando de backup suporta apenas SQLite.")
        return 2
    raw = settings.database_url.removeprefix("sqlite:///")
    source = Path(raw) if Path(raw).is_absolute() else BACKEND_DIR / raw
    if not source.exists():
        print(f"Banco não encontrado: {source}")
        return 1
    target_dir = BACKEND_DIR / "backups"
    target_dir.mkdir(exist_ok=True)
    target = target_dir / f"hestia-{datetime.now():%Y%m%d-%H%M%S}.db"
    with sqlite3.connect(source) as src, sqlite3.connect(target) as dst:
        src.backup(dst)
    print(f"Backup criado: {target}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Comandos administrativos do HÉSTIA")
    parser.add_argument("command", choices=["bootstrap", "backup"])
    args = parser.parse_args()
    return bootstrap() if args.command == "bootstrap" else backup_database()


if __name__ == "__main__":
    raise SystemExit(main())
