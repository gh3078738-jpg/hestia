from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select

from app.auth.dependencies import hash_password
from app.config import settings
from app.database import SessionLocal
from app.models import (
    Block, Employee, Maintenance, Notice, Notification, Package, Reservation,
    Resident, ResidentUnit, Space, SystemSetting, Unit, User, Vehicle, VisitorAccess,
)

DEFAULT_INITIAL_PASSWORD_HASH = "$argon2id$v=19$m=65536,t=3,p=4$bzn36yWc0h2u4i47duHiRQ$8apQDmOGaFpTCyXWEid1Urj/YIVzfAjFZfrt28Tlok0"


def _initial_password_hash() -> str:
    if settings.super_admin_initial_password is not None:
        return hash_password(settings.super_admin_initial_password.get_secret_value())
    return DEFAULT_INITIAL_PASSWORD_HASH


def _cpf(base_nine: str) -> str:
    digits = "".join(ch for ch in base_nine if ch.isdigit())[:9]
    if len(digits) != 9 or len(set(digits)) == 1:
        raise ValueError("Base de CPF de demonstração inválida")
    result = digits
    for length in (9, 10):
        total = sum(int(digit) * weight for digit, weight in zip(result[:length], range(length + 1, 1, -1)))
        check = (total * 10) % 11
        result += str(0 if check == 10 else check)
    return result


def _seed_demo(db, root_id: str) -> None:
    demo_hash = _initial_password_hash()
    now = datetime.now(timezone.utc)
    blocks = [
        Block(name="Ipê", address="Rua das Acácias, 120 · São Paulo/SP", description="Bloco residencial", units_count=2, status="ACTIVE"),
        Block(name="Manacá", address="Rua das Acácias, 120 · São Paulo/SP", description="Bloco residencial", units_count=1, status="ACTIVE"),
    ]
    db.add_all(blocks)
    db.flush()
    units = [
        Unit(number="304", block_id=blocks[0].id, status="ACTIVE"),
        Unit(number="305", block_id=blocks[0].id, status="ACTIVE"),
        Unit(number="102", block_id=blocks[1].id, status="ACTIVE"),
    ]
    db.add_all(units)
    spaces = [
        Space(name="Salão de festas", description="Espaço para eventos e confraternizações", capacity=60, location="Bloco Ipê · térreo", status="ACTIVE"),
        Space(name="Churrasqueira", description="Área gourmet de uso comum", capacity=18, location="Área de lazer", status="ACTIVE"),
    ]
    db.add_all(spaces)
    db.flush()

    people = [
        ("Mariana Oliveira", "mariana.oliveira@hestia.example.test", _cpf("529982247"), "(11) 98876-5432", units[0]),
        ("Rafael Santos", "rafael.santos@hestia.example.test", _cpf("168995350"), "(11) 97765-4321", units[2]),
    ]
    residents: list[User] = []
    for name, email, cpf, phone, unit in people:
        account = User(name=name, email=email, password_hash=demo_hash, role="RESIDENT", status="ACTIVE")
        profile = Resident(user=account, cpf=cpf, phone=phone)
        profile.units.append(ResidentUnit(unit=unit, is_owner=True))
        db.add(account)
        residents.append(account)
    porter = User(name="Carlos Ferreira", email="carlos.ferreira@hestia.example.test", password_hash=demo_hash, role="PORTER", status="ACTIVE")
    db.add(porter)
    db.flush()
    db.add(Employee(user_id=porter.id, name=porter.name, position="Porteiro", phone="(11) 96654-3210", status="ACTIVE"))
    db.add(Employee(name="Ana Paula Ribeiro", position="Zeladora", phone="(11) 95543-2109", status="ACTIVE"))

    db.add_all([
        Vehicle(plate="FIC2D34", brand="Toyota", model="Corolla", color="Prata", unit_id=units[0].id),
        Vehicle(plate="FIC3E45", brand="Honda", model="Fit", color="Azul", unit_id=units[2].id),
        Reservation(space_id=spaces[0].id, unit_id=units[0].id, resident_id=residents[0].id,
                    date=date.today() + timedelta(days=7), start_time="18:00", end_time="21:00", status="CONFIRMED"),
        VisitorAccess(name="Beatriz Lima", kind="Visitante", unit_id=units[0].id, arrival=now, status="IN_PROGRESS"),
        Package(item="Caixa de livros", unit_id=units[0].id, recipient="Mariana Oliveira", status="WAITING"),
        Maintenance(title="Lâmpada do corredor", unit_id=units[1].id, location="Bloco Ipê · 3º andar",
                    description="Lâmpada do corredor precisa ser substituída.", status="OPEN"),
        Notice(title="Manutenção preventiva dos elevadores", body="A equipe realizará uma revisão preventiva na próxima semana. Agradecemos a compreensão.",
               category="Manutenção", status="PUBLISHED", author_id=root_id),
    ])
    db.add(Notification(title="Bem-vindo ao HÉSTIA", body="Seu acesso ao portal do condomínio está pronto.",
                        audience="Todos os moradores"))


def initialize_system() -> None:
    """Create the permanent principal and seed demo data once without overwriting user data."""
    demo_tables = (User, Block, Unit, Resident, Employee, Space, Reservation, VisitorAccess, Package, Maintenance, Vehicle, Notice, Notification)
    with SessionLocal() as db:
        # Evaluate emptiness before creating the principal user.
        database_empty = all(db.scalar(select(func.count()).select_from(model)) == 0 for model in demo_tables)
        root_email = settings.super_admin_email.strip().lower()
        root = db.scalar(select(User).where(func.lower(User.email) == root_email))
        if root is None:
            root = User(
                name=settings.super_admin_name,
                email=root_email,
                password_hash=_initial_password_hash(),
                role="SUPER_ADMIN",
                status="ACTIVE",
            )
            db.add(root)
            db.flush()
        else:
            # Keep the existing hash/password; only ensure this designated account retains its role.
            root.name = settings.super_admin_name
            root.role = "SUPER_ADMIN"
            root.status = "ACTIVE"
        marker = db.get(SystemSetting, "demo_seeded_v1")
        if marker is None and database_empty and settings.auto_seed_demo:
            _seed_demo(db, root.id)
            db.add(SystemSetting(key="demo_seeded_v1", value="true"))
        elif marker is None:
            db.add(SystemSetting(key="demo_seeded_v1", value="skipped-existing-data"))
        db.commit()
