from __future__ import annotations

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import os
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

TEST_DB = Path(tempfile.gettempdir()) / "hestia-fastapi-tests.db"
TEST_DB.unlink(missing_ok=True)
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["JWT_SECRET"] = "test-only-secret-for-hestia-backend-2026-abcdefgh"
os.environ["FRONTEND_ORIGIN"] = "http://testserver"

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.auth.dependencies import hash_password
from app.database import Base, SessionLocal, engine
from app.main import app
from app.models import Block, Employee, Notification, Resident, ResidentUnit, Space, Unit, User, Vehicle
from app.bootstrap import initialize_system


PASSWORD = "Strong-Password-2026!"


def make_user(name: str, email: str, role: str) -> User:
    with SessionLocal() as db:
        user = User(name=name, email=email, password_hash=hash_password(PASSWORD), role=role, status="ACTIVE")
        db.add(user)
        db.commit()
        db.refresh(user)
        return user


def make_condominium(resident_user: User | None = None) -> tuple[Block, Unit, Space]:
    with SessionLocal() as db:
        block = Block(name="Ipê", units_count=2)
        db.add(block)
        db.flush()
        unit = Unit(number="304", block_id=block.id)
        other_unit = Unit(number="305", block_id=block.id)
        space = Space(name="Salão de festas", capacity=60)
        db.add_all([unit, other_unit, space])
        db.flush()
        if resident_user:
            resident = Resident(user_id=resident_user.id, phone="11999999999")
            db.add(resident)
            db.flush()
            db.add(ResidentUnit(resident_id=resident.id, unit_id=unit.id, is_owner=True))
        db.commit()
        db.refresh(block)
        db.refresh(unit)
        db.refresh(space)
        return block, unit, space


def login(client: TestClient, email: str) -> str:
    response = client.post("/api/auth/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return response.json()["token"]


def clear_tables() -> None:
    with engine.begin() as connection:
        for table in reversed(Base.metadata.sorted_tables):
            connection.execute(delete(table))


import pytest


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        clear_tables()
        yield test_client


def test_migration_health_and_database_file_created(client: TestClient):
    assert TEST_DB.exists()
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["database"] == "ok"


def test_login_and_me(client: TestClient):
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    token = login(client, admin.email)
    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json()["user"]["role"] == "ADMIN"
    assert client.get("/api/blocks").status_code == 401


def test_admin_crud_and_porter_rbac(client: TestClient):
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    porter = make_user("Porteiro", "porter@example.test", "PORTER")
    admin_headers = {"Authorization": f"Bearer {login(client, admin.email)}"}
    porter_headers = {"Authorization": f"Bearer {login(client, porter.email)}"}

    created = client.post("/api/blocks", headers=admin_headers, json={"name": "Ipê", "units": 10})
    assert created.status_code == 201, created.text
    block_id = created.json()["data"]["id"]
    assert client.get("/api/blocks", headers=admin_headers).json()["data"][0]["name"] == "Ipê"
    assert client.get("/api/blocks", headers=porter_headers).status_code == 403
    assert client.patch(f"/api/blocks/{block_id}", headers=admin_headers, json={"address": "Rua A"}).status_code == 200


def test_resident_can_only_read_own_vehicle_and_create_own_reservation(client: TestClient):
    resident_user = make_user("Moradora", "resident@example.test", "RESIDENT")
    _, own_unit, space = make_condominium(resident_user)
    with SessionLocal() as db:
        foreign_unit = Unit(number="999", block_id=own_unit.block_id)
        db.add(foreign_unit)
        db.flush()
        db.add(Vehicle(plate="ABC1234", unit_id=foreign_unit.id))
        db.commit()
        foreign_unit_id = foreign_unit.id
    login_response = client.post("/api/auth/login", json={"email": resident_user.email, "password": PASSWORD})
    assert login_response.status_code == 200
    assert login_response.json()["user"]["units"][0]["id"] == own_unit.id
    headers = {"Authorization": f"Bearer {login_response.json()['token']}"}

    assert client.get("/api/vehicles", headers=headers).json()["data"] == []
    past = client.post("/api/reservations", headers=headers, json={
        "space_id": space.id, "unit_id": own_unit.id, "date": "2000-01-01",
        "start_time": "18:00", "end_time": "20:00",
    })
    assert past.status_code == 422, past.text
    chosen_status = client.post("/api/reservations", headers=headers, json={
        "space_id": space.id, "unit_id": own_unit.id,
        "date": (datetime.now(ZoneInfo("America/Sao_Paulo")).date() + timedelta(days=1)).isoformat(),
        "start_time": "18:00", "end_time": "20:00", "status": "PENDING",
    })
    assert chosen_status.status_code == 403, chosen_status.text
    forbidden = client.post("/api/reservations", headers=headers, json={
        "space_id": space.id, "unit_id": foreign_unit_id, "date": (datetime.now(ZoneInfo("America/Sao_Paulo")).date() + timedelta(days=1)).isoformat(),
        "start_time": "18:00", "end_time": "20:00",
    })
    assert forbidden.status_code == 403, forbidden.text
    allowed = client.post("/api/reservations", headers=headers, json={
        "space_id": space.id, "unit_id": own_unit.id, "date": (datetime.now(ZoneInfo("America/Sao_Paulo")).date() + timedelta(days=1)).isoformat(),
        "start_time": "18:00", "end_time": "20:00",
    })
    assert allowed.status_code == 201, allowed.text
    assert allowed.json()["data"]["status"] == "Confirmada"
    other_user = make_user("Outro morador", "other@example.test", "RESIDENT")
    with SessionLocal() as db:
        other_resident = Resident(user_id=other_user.id)
        db.add(other_resident)
        db.flush()
        db.add(ResidentUnit(resident_id=other_resident.id, unit_id=own_unit.id))
        db.commit()
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    admin_headers = {"Authorization": f"Bearer {login(client, admin.email)}"}
    other_reservation = client.post("/api/reservations", headers=admin_headers, json={
        "space_id": space.id, "unit_id": own_unit.id, "resident_id": other_user.id, "date": (datetime.now(ZoneInfo("America/Sao_Paulo")).date() + timedelta(days=1)).isoformat(),
        "start_time": "21:00", "end_time": "22:00",
    })
    assert other_reservation.status_code == 201, other_reservation.text
    rows = client.get("/api/reservations", headers=headers).json()["data"]
    assert next(row for row in rows if row["id"] == other_reservation.json()["data"]["id"])["resident"] == "Horário ocupado"


def test_reservation_rejects_overlapping_times(client: TestClient):
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    _, unit, space = make_condominium()
    headers = {"Authorization": f"Bearer {login(client, admin.email)}"}
    first = client.post("/api/reservations", headers=headers, json={
        "space_id": space.id, "unit_id": unit.id, "date": (datetime.now(ZoneInfo("America/Sao_Paulo")).date() + timedelta(days=2)).isoformat(),
        "start_time": "18:00", "end_time": "20:00",
    })
    assert first.status_code == 201, first.text
    overlap = client.post("/api/reservations", headers=headers, json={
        "space_id": space.id, "unit_id": unit.id, "date": (datetime.now(ZoneInfo("America/Sao_Paulo")).date() + timedelta(days=2)).isoformat(),
        "start_time": "19:30", "end_time": "21:00",
    })
    assert overlap.status_code == 409


def test_simultaneous_reservations_allow_only_one(client: TestClient):
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    _, unit, space = make_condominium()
    token = login(client, admin.email)
    headers = {"Authorization": f"Bearer {token}"}
    payload = {"space_id": space.id, "unit_id": unit.id, "date": (datetime.now(ZoneInfo("America/Sao_Paulo")).date() + timedelta(days=3)).isoformat(), "start_time": "10:00", "end_time": "12:00"}

    def submit(_: int):
        return client.post("/api/reservations", headers=headers, json=payload).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(submit, range(2)))
    assert sorted(results) == [201, 409], results


def test_admin_creates_resident_and_delete_deactivates_login(client: TestClient):
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    block, unit, _ = make_condominium()
    headers = {"Authorization": f"Bearer {login(client, admin.email)}"}
    response = client.post("/api/residents", headers=headers, json={
        "name": "Nova Moradora", "email": "nova@example.test", "password": PASSWORD, "password_confirmation": PASSWORD,
        "cpf": "529.982.247-25",
        "unit_id": unit.id, "phone": "11988887777", "is_owner": True,
    })
    assert response.status_code == 201, response.text
    resident = response.json()["data"]
    assert resident["unit"] == f"{block.name} · {unit.number}"
    assert client.get("/api/residents", headers=headers).status_code == 200
    assert client.delete(f"/api/residents/{resident['id']}", headers=headers).status_code == 204
    assert client.post("/api/auth/login", json={"email": "nova@example.test", "password": PASSWORD}).status_code == 401


def test_porter_can_register_package_and_mark_pickup(client: TestClient):
    porter = make_user("Porteiro", "porter@example.test", "PORTER")
    _, unit, _ = make_condominium()
    headers = {"Authorization": f"Bearer {login(client, porter.email)}"}
    created = client.post("/api/packages", headers=headers, json={
        "item": "Caixa", "unit_id": unit.id, "recipient": "Moradora",
    })
    assert created.status_code == 201, created.text
    package_id = created.json()["data"]["id"]
    changed = client.patch(f"/api/packages/{package_id}/status", headers=headers, json={"status": "Retirada"})
    assert changed.status_code == 200, changed.text
    assert changed.json()["data"]["status"] == "Retirada"


def test_notification_visibility_and_read_are_scoped(client: TestClient):
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    resident_a = make_user("A", "a@example.test", "RESIDENT")
    resident_b = make_user("B", "b@example.test", "RESIDENT")
    admin_headers = {"Authorization": f"Bearer {login(client, admin.email)}"}
    a_headers = {"Authorization": f"Bearer {login(client, resident_a.email)}"}
    b_headers = {"Authorization": f"Bearer {login(client, resident_b.email)}"}
    private = client.post("/api/notifications", headers=admin_headers, json={
        "title": "Privada", "body": "Somente A", "audience": "A", "recipient_id": resident_a.id,
    })
    broadcast = client.post("/api/notifications", headers=admin_headers, json={
        "title": "Geral", "body": "Todos", "audience": "Todos os moradores",
    })
    internal = client.post("/api/notifications", headers=admin_headers, json={
        "title": "Interna", "body": "Somente equipe", "audience": "Portaria",
    })
    assert private.status_code == 201 and broadcast.status_code == 201 and internal.status_code == 201
    private_id = private.json()["data"]["id"]
    internal_id = internal.json()["data"]["id"]
    assert {item["title"] for item in client.get("/api/notifications", headers=a_headers).json()["data"]} == {"Privada", "Geral"}
    assert {item["title"] for item in client.get("/api/notifications", headers=b_headers).json()["data"]} == {"Geral"}
    assert client.patch(f"/api/notifications/{internal_id}/read", headers=a_headers).status_code == 404
    assert client.patch(f"/api/notifications/{private_id}/read", headers=b_headers).status_code == 404
    assert client.patch(f"/api/notifications/{private_id}/read", headers=a_headers).status_code == 200


def test_unit_resident_link_can_be_created_and_ended(client: TestClient):
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    porter = make_user("Porteiro", "porter@example.test", "PORTER")
    resident_user = make_user("Responsável", "owner@example.test", "RESIDENT")
    with SessionLocal() as db:
        db.add(Resident(user_id=resident_user.id))
        db.commit()
    block, _, _ = make_condominium()
    admin_headers = {"Authorization": f"Bearer {login(client, admin.email)}"}
    porter_headers = {"Authorization": f"Bearer {login(client, porter.email)}"}
    created = client.post("/api/units", headers=admin_headers, json={
        "number": "701", "block_id": block.id, "resident_id": resident_user.id,
    })
    assert created.status_code == 201, created.text
    unit = created.json()["data"]
    assert unit["resident"] == "Responsável"
    assert client.get("/api/units", headers=porter_headers).status_code == 200
    additional_user = make_user("Morador adicional", "additional@example.test", "RESIDENT")
    with SessionLocal() as db:
        additional = Resident(user_id=additional_user.id)
        db.add(additional)
        db.flush()
        db.add(ResidentUnit(resident_id=additional.id, unit_id=unit["id"]))
        db.commit()
    reassigned = client.patch(f"/api/units/{unit['id']}", headers=admin_headers, json={"resident_id": additional_user.id})
    assert reassigned.status_code == 200 and reassigned.json()["data"]["resident"] == "Morador adicional"
    with SessionLocal() as db:
        links = list(db.query(ResidentUnit).filter(ResidentUnit.unit_id == unit["id"]))
        assert len(links) == 2 and all(link.ended_at is None for link in links)
    assert client.patch(f"/api/units/{unit['id']}", headers=admin_headers, json={"resident_id": None}).status_code == 200
    refreshed = client.get("/api/units", headers=admin_headers).json()["data"]
    final_unit = next(row for row in refreshed if row["id"] == unit["id"])
    assert final_unit["resident"] == "—" and final_unit["status"] == "Ocupada"


def test_create_uses_schema_defaults_when_fields_are_omitted(client: TestClient):
    """Regressão: omitir status/kind/category/audience não pode causar erro 500."""
    admin = make_user("Admin", "admin@example.test", "ADMIN")
    _, unit, _ = make_condominium()
    headers = {"Authorization": f"Bearer {login(client, admin.email)}"}

    account = client.post("/api/accounts", headers=headers, json={
        "name": "Porteiro", "email": "porter@example.test", "password": "SenhaSegura#2026",
        "password_confirmation": "SenhaSegura#2026", "role": "PORTER",
    })
    assert account.status_code == 201, account.text
    visitor = client.post("/api/visitors", headers=headers, json={"name": "Visita", "unit_id": unit.id})
    assert visitor.status_code == 201, visitor.text
    notice = client.post("/api/notices", headers=headers, json={"title": "Aviso", "body": "Texto"})
    assert notice.status_code == 201, notice.text
    notification = client.post("/api/notifications", headers=headers, json={"title": "Aviso", "body": "Texto"})
    assert notification.status_code == 201, notification.text
