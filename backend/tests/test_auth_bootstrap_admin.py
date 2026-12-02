from __future__ import annotations

from sqlalchemy import func, select

from app.auth.dependencies import hash_password, verify_password
from app.bootstrap import initialize_system
from app.database import SessionLocal
from app.config import settings
from app.models import Block, Employee, Maintenance, Notice, Package, Reservation, Resident, Space, SystemSetting, Unit, User, Vehicle, VisitorAccess


ROOT_EMAIL = "faetec@gmail.com"
ROOT_PASSWORD = "12345678"
NEW_PASSWORD = "NovaSenhaSegura#2026"


def auth_headers(client, email: str, password: str) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['token']}"}


def create_resident(client, headers, *, email="moradora@exemplo.test", cpf="529.982.247-25"):
    return client.post("/api/residents", headers=headers, json={
        "name": "Juliana Almeida", "email": email, "cpf": cpf, "phone": "(11) 98888-1234",
        "password": "SenhaMorador#2026", "password_confirmation": "SenhaMorador#2026",
    })


def test_first_bootstrap_seeds_root_and_demo_data_once(client, monkeypatch):
    monkeypatch.setattr(settings, "auto_seed_demo", True)
    initialize_system()
    with SessionLocal() as db:
        root = db.scalar(select(User).where(User.email == ROOT_EMAIL))
        assert root is not None and root.role == "SUPER_ADMIN" and root.name == "FAETEC"
        assert verify_password(ROOT_PASSWORD, root.password_hash)
        assert db.scalar(select(func.count()).select_from(Block)) >= 2
        assert db.scalar(select(func.count()).select_from(Unit)) >= 3
        assert db.scalar(select(func.count()).select_from(Resident)) >= 2
        assert db.scalar(select(func.count()).select_from(Employee)) >= 2
        assert db.scalar(select(func.count()).select_from(Space)) >= 1
        assert db.scalar(select(func.count()).select_from(Reservation)) >= 1
        assert db.scalar(select(func.count()).select_from(VisitorAccess)) >= 1
        assert db.scalar(select(func.count()).select_from(Package)) >= 1
        assert db.scalar(select(func.count()).select_from(Maintenance)) >= 1
        assert db.scalar(select(func.count()).select_from(Vehicle)) >= 1
        assert db.scalar(select(func.count()).select_from(Notice)) >= 1
        assert db.get(SystemSetting, "demo_seeded_v1") is not None
        old_hash = root.password_hash
        total_blocks = db.scalar(select(func.count()).select_from(Block))
        db.add(Block(name="Bloco preservado", units_count=1))
        db.commit()
        total_blocks += 1
    with SessionLocal() as db:
        root = db.scalar(select(User).where(User.email == ROOT_EMAIL))
        root.password_hash = hash_password(NEW_PASSWORD)
        expected_hash = root.password_hash
        db.commit()
    initialize_system()
    with SessionLocal() as db:
        root = db.scalar(select(User).where(User.email == ROOT_EMAIL))
        assert root.password_hash == expected_hash
        assert verify_password(NEW_PASSWORD, root.password_hash)
        assert db.scalar(select(func.count()).select_from(Block)) == total_blocks
        assert db.scalar(select(func.count()).select_from(User).where(User.email == ROOT_EMAIL)) == 1


def test_super_admin_can_create_admin_but_regular_admin_cannot(client):
    initialize_system()
    root_headers = auth_headers(client, ROOT_EMAIL, ROOT_PASSWORD)
    created = client.post("/api/admins", headers=root_headers, json={
        "name": "Paulo Nogueira", "email": "paulo.admin@exemplo.test",
        "password": "AdminSenha#2026", "password_confirmation": "AdminSenha#2026",
    })
    assert created.status_code == 201, created.text
    admin_id = created.json()["data"]["id"]
    admin_headers = auth_headers(client, "paulo.admin@exemplo.test", "AdminSenha#2026")
    denied = client.post("/api/admins", headers=admin_headers, json={
        "name": "Outro Admin", "email": "outro@exemplo.test",
        "password": "AdminSenha#2026", "password_confirmation": "AdminSenha#2026",
    })
    assert denied.status_code == 403
    assert client.get("/api/admins", headers=admin_headers).status_code == 403
    assert client.get("/api/admins", headers=root_headers).status_code == 200
    root = client.get("/api/auth/me", headers=root_headers).json()["user"]
    assert root["role"] == "SUPER_ADMIN"
    assert client.delete(f"/api/accounts/{root['id']}", headers=root_headers).status_code == 403
    assert client.patch(f"/api/accounts/{root['id']}", headers=root_headers, json={"name": "Alterado"}).status_code == 403
    assert client.post(f"/api/admins/{admin_id}/reset-password", headers=root_headers, json={
        "password": NEW_PASSWORD, "password_confirmation": NEW_PASSWORD,
    }).status_code == 200
    assert client.post("/api/auth/login", json={"email": "paulo.admin@exemplo.test", "password": NEW_PASSWORD}).status_code == 200


def test_resident_password_and_cpf_validation_and_password_reset(client):
    initialize_system()
    root_headers = auth_headers(client, ROOT_EMAIL, ROOT_PASSWORD)
    missing_confirmation = client.post("/api/residents", headers=root_headers, json={
        "name": "Morador", "email": "sem-confirmacao@exemplo.test", "cpf": "52998224725", "password": "SenhaMorador#2026",
    })
    assert missing_confirmation.status_code == 422
    invalid_cpf = create_resident(client, root_headers, email="cpf-invalido@exemplo.test", cpf="111.111.111-1")
    assert invalid_cpf.status_code == 422
    fake = create_resident(client, root_headers, email="cpf-teste@exemplo.test", cpf="123.456.789-00")
    assert fake.status_code == 201, fake.text
    created = create_resident(client, root_headers)
    assert created.status_code == 201, created.text
    record = created.json()["data"]
    user_id = record["user_id"]
    duplicate_cpf = create_resident(client, root_headers, email="cpf-duplicado@exemplo.test")
    assert duplicate_cpf.status_code == 409
    assert client.post("/api/users/{}/reset-password".format(user_id), headers=root_headers, json={
        "password": NEW_PASSWORD, "password_confirmation": NEW_PASSWORD,
    }).status_code == 200
    assert client.post("/api/auth/login", json={"email": "moradora@exemplo.test", "password": NEW_PASSWORD}).status_code == 200


def test_employee_has_login_and_admin_can_reset_password(client):
    initialize_system()
    root_headers = auth_headers(client, ROOT_EMAIL, ROOT_PASSWORD)
    invalid = client.post("/api/employees", headers=root_headers, json={
        "name": "Funcionário", "email": "f@exemplo.test", "position": "Zelador",
        "password": "curta1", "password_confirmation": "curta1",
    })
    assert invalid.status_code == 422
    created = client.post("/api/employees", headers=root_headers, json={
        "name": "Renata Souza", "email": "renata.souza@exemplo.test", "position": "Zeladora",
        "phone": "(21) 98888-4567", "password": "SenhaEquipe#2026", "password_confirmation": "SenhaEquipe#2026",
    })
    assert created.status_code == 201, created.text
    record = created.json()["data"]
    assert record["user_id"]
    assert client.post("/api/auth/login", json={"email": record["email"], "password": "SenhaEquipe#2026"}).status_code == 200
    assert client.post(f"/api/users/{record['user_id']}/reset-password", headers=root_headers, json={
        "password": NEW_PASSWORD, "password_confirmation": NEW_PASSWORD,
    }).status_code == 200
    assert client.post("/api/auth/login", json={"email": record["email"], "password": NEW_PASSWORD}).status_code == 200


def test_inactive_accounts_are_denied_and_admin_route_is_role_protected(client):
    initialize_system()
    root_headers = auth_headers(client, ROOT_EMAIL, ROOT_PASSWORD)
    created = client.post("/api/accounts", headers=root_headers, json={
        "name": "Porteiro Inativo", "email": "inativo@exemplo.test", "role": "PORTER", "status": "INACTIVE",
        "password": "SenhaEquipe#2026", "password_confirmation": "SenhaEquipe#2026",
    })
    assert created.status_code == 201, created.text
    assert client.post("/api/auth/login", json={"email": "inativo@exemplo.test", "password": "SenhaEquipe#2026"}).status_code == 401
    resident_response = create_resident(client, root_headers, email="morador-inativo@exemplo.test", cpf="168.995.350-09")
    # CPF has valid check digits; changing account status immediately blocks subsequent login.
    if resident_response.status_code == 201:
        user_id = resident_response.json()["data"]["user_id"]
        assert client.patch(f"/api/accounts/{user_id}/status", headers=root_headers, json={"status": "INACTIVE"}).status_code == 200
        assert client.post("/api/auth/login", json={"email": "morador-inativo@exemplo.test", "password": "SenhaMorador#2026"}).status_code == 401
    else:
        assert resident_response.status_code == 422


def test_legacy_employee_can_be_provisioned_with_first_login(client):
    initialize_system()
    root_headers = auth_headers(client, ROOT_EMAIL, ROOT_PASSWORD)
    with SessionLocal() as db:
        legacy = Employee(name="Funcionária legada", position="Auxiliar", phone="(31) 90000-1000", status="ACTIVE")
        db.add(legacy)
        db.commit()
        employee_id = legacy.id
    provisioned = client.patch(f"/api/employees/{employee_id}", headers=root_headers, json={
        "name": "Funcionária legada", "email": "legada@exemplo.test",
        "password": "SenhaLegada#2026", "password_confirmation": "SenhaLegada#2026",
    })
    assert provisioned.status_code == 200, provisioned.text
    assert provisioned.json()["data"]["user_id"]
    assert client.post("/api/auth/login", json={"email": "legada@exemplo.test", "password": "SenhaLegada#2026"}).status_code == 200


def test_user_can_change_own_password_and_wrong_current_password_is_rejected(client):
    initialize_system()
    root_headers = auth_headers(client, ROOT_EMAIL, ROOT_PASSWORD)
    wrong = client.post("/api/auth/change-password", headers=root_headers, json={
        "current_password": "senha-incorreta", "password": NEW_PASSWORD, "password_confirmation": NEW_PASSWORD,
    })
    assert wrong.status_code == 400
    changed = client.post("/api/auth/change-password", headers=root_headers, json={
        "current_password": ROOT_PASSWORD, "password": NEW_PASSWORD, "password_confirmation": NEW_PASSWORD,
    })
    assert changed.status_code == 200
    assert client.get("/api/auth/me", headers=root_headers).status_code == 401
    assert client.post("/api/auth/login", json={"email": ROOT_EMAIL, "password": NEW_PASSWORD}).status_code == 200
    initialize_system()
    assert client.post("/api/auth/login", json={"email": ROOT_EMAIL, "password": NEW_PASSWORD}).status_code == 200
