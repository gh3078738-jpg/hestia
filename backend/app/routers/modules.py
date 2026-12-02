from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ValidationError
from pydantic_core import PydanticUndefined
from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.auth.dependencies import get_current_user, hash_password
from app.database import get_db
from app.models import (
    Block, Employee, Maintenance, Notice, Notification, Package, Reservation,
    Resident, ResidentUnit, Space, Unit, User, Vehicle, VisitorAccess,
)
from app.schemas import (
    AccountCreate, BlockCreate, EmployeeCreate, MaintenanceCreate, NoticeCreate,
    NotificationCreate, PackageCreate, ReservationCreate, SpaceCreate, UnitCreate,
    VehicleCreate, VisitorCreate, ResidentCreate, normalize_cpf,
)

router = APIRouter(tags=["modules"])
MODULE_MODELS = {
    "accounts": User,
    "blocks": Block,
    "units": Unit,
    "employees": Employee,
    "residents": Resident,
    "spaces": Space,
    "reservations": Reservation,
    "visitors": VisitorAccess,
    "packages": Package,
    "maintenance": Maintenance,
    "vehicles": Vehicle,
    "notices": Notice,
    "notifications": Notification,
}
ROLE_MODULES = {
    "ADMIN": set(MODULE_MODELS),
    "SUPER_ADMIN": set(MODULE_MODELS),
    "PORTER": {"visitors", "packages", "maintenance", "units"},
    "RESIDENT": {"reservations", "notices", "vehicles", "notifications", "spaces"},
}
CREATE_SCHEMAS: dict[str, type[BaseModel]] = {
    "accounts": AccountCreate,
    "blocks": BlockCreate,
    "units": UnitCreate,
    "employees": EmployeeCreate,
    "residents": ResidentCreate,
    "spaces": SpaceCreate,
    "reservations": ReservationCreate,
    "visitors": VisitorCreate,
    "packages": PackageCreate,
    "maintenance": MaintenanceCreate,
    "vehicles": VehicleCreate,
    "notices": NoticeCreate,
    "notifications": NotificationCreate,
}
STATUS_MAP = {
    "Ativo": "ACTIVE", "Ativa": "ACTIVE", "Inativo": "INACTIVE", "Inativa": "INACTIVE",
    "Ocupada": "ACTIVE", "Disponível": "ACTIVE", "Confirmada": "CONFIRMED",
    "Pendente": "PENDING", "Cancelada": "CANCELLED", "Em andamento": "IN_PROGRESS",
    "Encerrada": "CLOSED", "Aguardando retirada": "WAITING", "Retirada": "PICKED_UP",
    "Aberta": "OPEN", "Concluída": "DONE", "Publicado": "PUBLISHED", "Rascunho": "DRAFT",
}
STATUS_LABEL = {
    "ACTIVE": "Ativo", "INACTIVE": "Inativo", "CONFIRMED": "Confirmada",
    "PENDING": "Pendente", "CANCELLED": "Cancelada", "IN_PROGRESS": "Em andamento",
    "CLOSED": "Encerrada", "WAITING": "Aguardando retirada", "PICKED_UP": "Retirada",
    "OPEN": "Aberta", "DONE": "Concluída", "PUBLISHED": "Publicado", "DRAFT": "Rascunho",
}


def is_admin(user: User) -> bool:
    return user.role in {"ADMIN", "SUPER_ADMIN"}


def ensure_module(module: str, user: User, *, write: bool = False) -> None:
    if module not in MODULE_MODELS:
        raise HTTPException(404, "Módulo não encontrado.")
    if module not in ROLE_MODULES.get(user.role, set()):
        raise HTTPException(403, "Perfil sem permissão para este módulo.")
    if write and user.role == "RESIDENT" and module not in {"reservations", "vehicles", "notifications"}:
        raise HTTPException(403, "Moradores não podem alterar este módulo.")
    if write and user.role == "PORTER" and module not in {"visitors", "packages", "maintenance"}:
        raise HTTPException(403, "Porteiros não podem alterar este módulo.")


def parse_body(module: str, body: dict[str, Any]) -> dict[str, Any]:
    schema = CREATE_SCHEMAS[module]
    try:
        validated = schema.model_validate(body)
    except ValidationError as exc:
        raise HTTPException(422, detail=exc.errors(include_url=False, include_context=False)) from exc
    data = validated.model_dump(exclude_unset=True)
    # exclude_unset descarta os padrões do schema (status, kind, category, audience...);
    # aplica-se aqui apenas padrões não nulos, para que campos omitidos não causem KeyError.
    for name, field in type(validated).model_fields.items():
        if name not in data and field.default is not PydanticUndefined and field.default is not None:
            data[name] = field.default
    return data


def active_unit_ids(db: Session, user: User) -> list[str]:
    resident = db.scalar(select(Resident).where(Resident.user_id == user.id))
    if resident is None:
        return []
    return list(db.scalars(select(ResidentUnit.unit_id).join(Unit, Unit.id == ResidentUnit.unit_id).where(
        ResidentUnit.resident_id == resident.id,
        ResidentUnit.ended_at.is_(None),
        Unit.status == "ACTIVE",
    )))


def unit_label(unit: Unit | None) -> str:
    return f"{unit.block.name} · {unit.number}" if unit else "Área comum"


def set_unit_resident(db: Session, unit: Unit, resident_user_id: str | None) -> None:
    if not resident_user_id:
        for link in unit.residents:
            if link.ended_at is None and link.is_owner:
                link.is_owner = False
        return
    resident = db.scalar(select(Resident).where(
        or_(Resident.user_id == resident_user_id, Resident.id == resident_user_id)
    ))
    if resident is None:
        raise HTTPException(404, "Morador responsável não encontrado.")
    for current in unit.residents:
        if current.ended_at is None:
            current.is_owner = current.resident_id == resident.id
    link = db.get(ResidentUnit, (resident.id, unit.id))
    if link is None:
        db.add(ResidentUnit(resident_id=resident.id, unit_id=unit.id, is_owner=True))
    else:
        link.ended_at = None
        link.is_owner = True


def serialize(module: str, item: Any) -> dict[str, Any]:
    if module == "accounts":
        return {"id": item.id, "name": item.name, "email": item.email,
                "profile": {"ADMIN": "Administrador", "PORTER": "Porteiro", "RESIDENT": "Morador"}.get(item.role, item.role),
                "role": item.role, "status": "Ativa" if item.status == "ACTIVE" else "Inativa"}
    if module == "blocks":
        return {"id": item.id, "name": item.name, "address": item.address or "",
                "units": str(item.units_count), "status": "Ativo" if item.status == "ACTIVE" else "Inativo"}
    if module == "units":
        active_links = [link for link in item.residents if link.ended_at is None]
        current = next((link for link in active_links if link.is_owner), None)
        return {"id": item.id, "unit": item.number, "block": item.block.name,
                "resident": current.resident.user.name if current else "—",
                "resident_id": current.resident.user_id if current else None,
                "block_id": item.block_id,
                "status": "Inativa" if item.status != "ACTIVE" else "Ocupada" if active_links else "Disponível"}
    if module == "employees":
        return {"id": item.id, "user_id": item.user_id, "email": item.user.email if item.user else "",
                "role": item.user.role if item.user else None, "name": item.name, "position": item.position or "",
                "phone": item.phone or "", "status": "Ativo" if item.status == "ACTIVE" else "Inativo"}
    if module == "residents":
        active = next((link for link in item.units if link.ended_at is None), None)
        return {"id": item.id, "user_id": item.user_id, "name": item.user.name,
                "unit": unit_label(active.unit) if active else "—", "unit_id": active.unit_id if active else None,
                "email": item.user.email, "phone": item.phone or "", "cpf": item.cpf or "",
                "status": "Ativo" if item.user.status == "ACTIVE" else "Inativo"}
    if module == "spaces":
        return {"id": item.id, "name": item.name,
                "capacity": f"{item.capacity} pessoas" if item.capacity else "",
                "location": item.location or "", "description": item.description or "",
                "status": "Ativo" if item.status == "ACTIVE" else "Inativo"}
    if module == "reservations":
        return {"id": item.id, "space": item.space.name, "space_id": item.space_id,
                "unit": unit_label(item.unit),
                "date": item.date.isoformat(), "time": f"{item.start_time} – {item.end_time}",
                "start_time": item.start_time, "end_time": item.end_time, "resident_id": item.resident_id,
                "resident": item.resident.name if item.resident else "Morador",
                "unit_id": item.unit_id, "status": STATUS_LABEL.get(item.status, item.status)}
    if module == "visitors":
        return {"id": item.id, "name": item.name, "kind": item.kind,
                "unit": unit_label(item.unit), "unit_id": item.unit_id,
                "arrival": item.arrival.isoformat(), "departure": item.departure.isoformat() if item.departure else None,
                "status": STATUS_LABEL.get(item.status, item.status)}
    if module == "packages":
        return {"id": item.id, "item": item.item, "unit": unit_label(item.unit),
                "unit_label": unit_label(item.unit), "unit_id": item.unit_id,
                "resident": item.recipient or "", "received": item.received_at.isoformat(),
                "status": STATUS_LABEL.get(item.status, item.status)}
    if module == "maintenance":
        return {"id": item.id, "title": item.title, "unit": unit_label(item.unit),
                "unit_id": item.unit_id, "location": item.location or "", "description": item.description,
                "opened": item.opened_at.isoformat(), "status": STATUS_LABEL.get(item.status, item.status)}
    if module == "vehicles":
        return {"id": item.id, "plate": item.plate, "brand": item.brand or "", "model": item.model or "",
                "color": item.color or "", "unit": unit_label(item.unit), "unit_id": item.unit_id}
    if module == "notices":
        return {"id": item.id, "title": item.title, "body": item.body, "category": item.category,
                "status": STATUS_LABEL.get(item.status, item.status), "author": item.author.name,
                "date": item.created_at.date().isoformat()}
    if module == "notifications":
        return {"id": item.id, "title": item.title, "body": item.body, "audience": item.audience,
                "recipient_id": item.recipient_id, "read": item.read_at is not None,
                "read_at": item.read_at.isoformat() if item.read_at else None,
                "date": item.created_at.isoformat()}
    raise HTTPException(404, "Módulo não encontrado.")


def load_rows(db: Session, module: str, user: User) -> list[Any]:
    model = MODULE_MODELS[module]
    statement = select(model)
    if module == "units":
        statement = statement.options(joinedload(Unit.block), selectinload(Unit.residents).joinedload(ResidentUnit.resident).joinedload(Resident.user))
    elif module == "residents":
        statement = statement.options(joinedload(Resident.user), selectinload(Resident.units).joinedload(ResidentUnit.unit).joinedload(Unit.block))
    elif module == "reservations":
        statement = statement.options(joinedload(Reservation.space), joinedload(Reservation.unit).joinedload(Unit.block), joinedload(Reservation.resident))
    elif module == "visitors":
        statement = statement.options(joinedload(VisitorAccess.unit).joinedload(Unit.block))
    elif module == "packages":
        statement = statement.options(joinedload(Package.unit).joinedload(Unit.block))
    elif module == "maintenance":
        statement = statement.options(joinedload(Maintenance.unit))
    elif module == "vehicles":
        statement = statement.options(joinedload(Vehicle.unit).joinedload(Unit.block))
    elif module == "notices":
        statement = statement.options(joinedload(Notice.author))
    elif module == "notifications":
        if not is_admin(user):
            statement = statement.where(or_(
                Notification.recipient_id == user.id,
                and_(Notification.recipient_id.is_(None), Notification.audience.in_({"Todos os moradores", "Moradores", "RESIDENT"})),
            ))
    elif module == "accounts":
        statement = statement.options(joinedload(User.resident))
        if user.role == "ADMIN":
            statement = statement.where(User.role != "SUPER_ADMIN")

    if user.role == "RESIDENT":
        own_units = active_unit_ids(db, user)
        if module == "reservations":
            statement = statement.where(or_(Reservation.resident_id == user.id, Reservation.status != "CANCELLED"))
        elif module == "vehicles":
            statement = statement.where(Vehicle.unit_id.in_(own_units))
        elif module == "notices":
            statement = statement.where(Notice.status == "PUBLISHED")

    created = getattr(model, "created_at", None)
    if created is not None:
        statement = statement.order_by(created.desc())
    return list(db.scalars(statement).unique())


def resolve_unit(db: Session, data: dict[str, Any], user: User, *, required: bool = False) -> Unit | None:
    unit_id = data.get("unit_id") or data.get("unitId")
    if unit_id:
        unit = db.get(Unit, unit_id)
    elif data.get("unit"):
        label = str(data["unit"]).strip()
        number = label.split("·")[-1].strip()
        block_name = label.split("·")[0].strip() if "·" in label else None
        query = select(Unit).join(Block).where(Unit.number == number)
        if block_name:
            query = query.where(Block.name == block_name)
        unit = db.scalar(query)
    elif user.role == "RESIDENT":
        ids = active_unit_ids(db, user)
        unit = db.get(Unit, ids[0]) if len(ids) == 1 else None
    else:
        unit = None
    if unit_id and unit is None:
        raise HTTPException(404, "Unidade não encontrada.")
    if unit is not None and unit.status != "ACTIVE":
        raise HTTPException(422, "A unidade selecionada está inativa.")
    if user.role == "RESIDENT" and unit is not None and unit.id not in active_unit_ids(db, user):
        raise HTTPException(403, "Você não tem vínculo ativo com esta unidade.")
    if required and unit is None:
        raise HTTPException(422, "Informe uma unidade válida.")
    return unit


def create_record(db: Session, module: str, data: dict[str, Any], user: User) -> Any:
    if module == "accounts":
        if data["role"] == "RESIDENT":
            raise HTTPException(422, "Cadastre moradores pelo módulo Moradores para criar também o perfil e o vínculo da unidade.")
        email = data["email"].strip().lower()
        if db.scalar(select(User.id).where(func.lower(User.email) == email)):
            raise HTTPException(409, "E-mail já cadastrado.")
        item = User(name=data["name"], email=email, password_hash=hash_password(data["password"]), role=data["role"], status=data["status"])
    elif module == "blocks":
        item = Block(name=data["name"], address=data.get("address"), description=data.get("description"), units_count=data.get("units", 0), status="ACTIVE")
    elif module == "units":
        block = db.get(Block, data.get("block_id")) if data.get("block_id") else db.scalar(select(Block).where(Block.name == data.get("block")))
        if block is None:
            raise HTTPException(422, "Informe um bloco existente.")
        item = Unit(number=data["number"], block_id=block.id, status=data.get("status", "ACTIVE"))
        db.add(item)
        db.flush()
        set_unit_resident(db, item, data.get("resident_id"))
        return item
    elif module == "employees":
        email = data["email"].strip().lower()
        if db.scalar(select(User.id).where(func.lower(User.email) == email)):
            raise HTTPException(409, "E-mail já cadastrado.")
        account = User(name=data["name"], email=email, password_hash=hash_password(data["password"]), role="PORTER", status=data.get("status", "ACTIVE"))
        item = Employee(user=account, name=data["name"], position=data.get("position"), phone=data.get("phone"), status=data.get("status", "ACTIVE"))
    elif module == "residents":
        email = data["email"].lower()
        if db.scalar(select(User.id).where(func.lower(User.email) == email)):
            raise HTTPException(409, "E-mail já cadastrado.")
        cpf = normalize_cpf(data.get("cpf"))
        if cpf:
            for saved_cpf in db.scalars(select(Resident.cpf)):
                try:
                    if saved_cpf and normalize_cpf(saved_cpf) == cpf:
                        raise HTTPException(409, "CPF já cadastrado.")
                except ValueError:
                    continue
        account = User(name=data["name"], email=email, password_hash=hash_password(data["password"]), role="RESIDENT", status="ACTIVE")
        resident = Resident(user=account, cpf=cpf, phone=data.get("phone"))
        unit = resolve_unit(db, {"unit_id": data.get("unit_id")}, user, required=False) if data.get("unit_id") else None
        if unit:
            resident.units.append(ResidentUnit(unit=unit, is_owner=data.get("is_owner", False)))
        db.add(account)
        db.flush()
        return resident
    elif module == "spaces":
        item = Space(**data)
    elif module == "visitors":
        unit = resolve_unit(db, data, user)
        item = VisitorAccess(name=data["name"], kind=data["kind"], unit_id=unit.id if unit else None)
    elif module == "packages":
        unit = resolve_unit(db, data, user, required=True)
        item = Package(item=data["item"], unit_id=unit.id, recipient=data.get("recipient"))
    elif module == "maintenance":
        unit = resolve_unit(db, data, user)
        item = Maintenance(title=data["title"], description=data["description"], location=data.get("location"), unit_id=unit.id if unit else None)
    elif module == "vehicles":
        unit = resolve_unit(db, data, user, required=True)
        item = Vehicle(plate=data["plate"].upper(), brand=data.get("brand"), model=data.get("model"), color=data.get("color"), unit_id=unit.id)
    elif module == "reservations":
        item = create_reservation(db, data, user)
        return item
    elif module == "notices":
        item = Notice(title=data["title"], body=data["body"], category=data["category"], status=data["status"], author_id=user.id)
    elif module == "notifications":
        recipient_id = data.get("recipient_id")
        if recipient_id and db.get(User, recipient_id) is None:
            raise HTTPException(404, "Destinatário não encontrado.")
        item = Notification(title=data["title"], body=data["body"], audience=data["audience"], recipient_id=recipient_id)
    else:
        raise HTTPException(400, "Criação não disponível para este módulo.")
    db.add(item)
    db.flush()
    return item


def parse_time_range(data: dict[str, Any]) -> tuple[str, str]:
    start = data.get("start_time")
    end = data.get("end_time")
    if (not start or not end) and data.get("time"):
        parts = str(data["time"]).replace("–", "-").split("-")
        if len(parts) == 2:
            start, end = (part.strip() for part in parts)
    if not start or not end or start >= end:
        raise HTTPException(422, "Informe um intervalo de horário válido.")
    return start, end


def create_reservation(db: Session, data: dict[str, Any], user: User) -> Reservation:
    if data["date"] < datetime.now(ZoneInfo("America/Sao_Paulo")).date():
        raise HTTPException(422, "Não é possível reservar uma data passada.")
    # SQLite IMMEDIATE obtains the write reservation before checking overlap, preventing
    # two application workers from both passing the availability query.
    if db.bind and db.bind.dialect.name == "sqlite":
        try:
            db.connection().exec_driver_sql("BEGIN IMMEDIATE")
        except OperationalError as exc:
            raise HTTPException(409, "Não foi possível reservar agora; tente novamente.") from exc
    space = db.get(Space, data.get("space_id")) if data.get("space_id") else db.scalar(select(Space).where(Space.name == data.get("space")))
    if space is None or space.status != "ACTIVE":
        raise HTTPException(422, "Selecione um espaço coletivo ativo.")
    resident_id = user.id if user.role == "RESIDENT" else data.get("resident_id")
    resident_unit_ids: list[str] = []
    if resident_id and is_admin(user):
        resident_user = db.get(User, resident_id)
        if resident_user is None or resident_user.role != "RESIDENT":
            raise HTTPException(422, "Selecione um morador válido.")
        if db.scalar(select(Resident.id).where(Resident.user_id == resident_id)) is None:
            raise HTTPException(422, "O morador selecionado não possui cadastro ativo.")
        resident_unit_ids = active_unit_ids(db, resident_user)
        if not data.get("unit_id") and not data.get("unit"):
            if len(resident_unit_ids) == 1:
                data["unit_id"] = resident_unit_ids[0]
            elif len(resident_unit_ids) > 1:
                raise HTTPException(422, "Selecione a unidade vinculada ao morador.")
    unit = resolve_unit(db, data, user, required=True)
    if resident_id and is_admin(user) and unit.id not in resident_unit_ids:
        raise HTTPException(422, "A unidade não está vinculada ao morador selecionado.")
    start, end = parse_time_range(data)
    conflict = db.scalar(select(Reservation.id).where(
        Reservation.space_id == space.id,
        Reservation.date == data["date"],
        Reservation.status != "CANCELLED",
        Reservation.start_time < end,
        Reservation.end_time > start,
    ).limit(1))
    if conflict:
        raise HTTPException(409, "Este espaço já está reservado em um horário sobreposto.")
    if resident_id and db.get(User, resident_id) is None:
        raise HTTPException(422, "Morador não encontrado.")
    if user.role == "RESIDENT":
        resident = db.scalar(select(Resident).where(Resident.user_id == user.id))
        if resident is None or unit.id not in active_unit_ids(db, user):
            raise HTTPException(403, "É necessário ter vínculo ativo com a unidade para reservar.")
    item = Reservation(space_id=space.id, unit_id=unit.id, resident_id=resident_id,
                       date=data["date"], start_time=start, end_time=end, status="CONFIRMED" if user.role == "RESIDENT" else data.get("status", "CONFIRMED"))
    db.add(item)
    db.flush()
    db.refresh(item)
    return item


@router.get("/{module}")
def list_module(module: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    ensure_module(module, user)
    rows = []
    for item in load_rows(db, module, user):
        row = serialize(module, item)
        if module == "reservations" and user.role == "RESIDENT" and item.resident_id != user.id:
            row["resident"] = "Horário ocupado"
            row["resident_id"] = None
            row["unit_id"] = None
            row["unit"] = "—"
        rows.append(row)
    return {"data": rows}


@router.post("/{module}", status_code=status.HTTP_201_CREATED)
def create_module(module: str, body: dict[str, Any], user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    ensure_module(module, user, write=True)
    if module == "reservations" and user.role == "RESIDENT" and "status" in body:
        raise HTTPException(403, "A situação da reserva é definida pelo sistema.")
    values = parse_body(module, body)
    if module in {"accounts", "blocks", "units", "employees", "residents", "spaces", "notices", "notifications"} and not is_admin(user):
        raise HTTPException(403, "Apenas administradores podem cadastrar este tipo de registro.")
    if module == "notifications" and not is_admin(user):
        raise HTTPException(403, "Apenas administradores podem enviar notificações.")
    try:
        item = create_record(db, module, values, user)
        db.commit()
        db.refresh(item)
        db.expire_all()
        item = db.scalar(select(MODULE_MODELS[module]).where(MODULE_MODELS[module].id == item.id))
        # Load relations needed by the public display serializer.
        for relation in {
            "units": [joinedload(Unit.block), selectinload(Unit.residents).joinedload(ResidentUnit.resident).joinedload(Resident.user)],
            "residents": [joinedload(Resident.user), selectinload(Resident.units).joinedload(ResidentUnit.unit).joinedload(Unit.block)],
            "reservations": [joinedload(Reservation.space), joinedload(Reservation.unit).joinedload(Unit.block), joinedload(Reservation.resident)],
            "visitors": [joinedload(VisitorAccess.unit).joinedload(Unit.block)],
            "packages": [joinedload(Package.unit).joinedload(Unit.block)],
            "maintenance": [joinedload(Maintenance.unit)],
            "vehicles": [joinedload(Vehicle.unit).joinedload(Unit.block)],
            "notices": [joinedload(Notice.author)],
        }.get(module, []):
            db.refresh(item)
        return {"data": serialize(module, item)}
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Registro duplicado ou relação inválida.") from exc
    except Exception:
        db.rollback()
        raise


@router.patch("/{module}/{record_id}/status")
def update_status(module: str, record_id: str, body: dict[str, Any], user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    ensure_module(module, user, write=True)
    model = MODULE_MODELS[module]
    item = db.get(model, record_id)
    if item is None:
        raise HTTPException(404, "Registro não encontrado.")
    raw = body.get("status")
    value = STATUS_MAP.get(str(raw), str(raw))
    allowed = {
        "accounts": {"ACTIVE", "INACTIVE"}, "blocks": {"ACTIVE", "INACTIVE"}, "units": {"ACTIVE", "INACTIVE"},
        "employees": {"ACTIVE", "INACTIVE"}, "spaces": {"ACTIVE", "INACTIVE"},
        "reservations": {"CONFIRMED", "PENDING", "CANCELLED"},
        "visitors": {"IN_PROGRESS", "CLOSED"}, "packages": {"WAITING", "PICKED_UP"},
        "maintenance": {"OPEN", "IN_PROGRESS", "DONE"}, "notices": {"PUBLISHED", "DRAFT"},
    }.get(module)
    if not allowed or value not in allowed:
        raise HTTPException(422, "Status inválido para este módulo.")
    if module == "accounts" and not is_admin(user):
        raise HTTPException(403, "Apenas administradores podem alterar contas.")
    if module == "accounts" and item.role == "SUPER_ADMIN":
        raise HTTPException(403, "A conta do administrador principal é protegida.")
    if module == "reservations" and user.role == "RESIDENT" and item.resident_id != user.id:
        raise HTTPException(403, "Você só pode alterar suas próprias reservas.")
    if module == "reservations" and user.role == "RESIDENT" and value != "CANCELLED":
        raise HTTPException(403, "Moradores só podem cancelar as próprias reservas.")
    if module == "visitors" and value != "CLOSED" and not is_admin(user):
        raise HTTPException(403, "Porteiros podem encerrar acessos, mas não reabri-los por esta rota.")
    if module == "packages" and value != "PICKED_UP" and not is_admin(user):
        raise HTTPException(403, "Porteiros podem registrar a retirada, mas não reabri-la por esta rota.")
    item.status = value
    if module == "visitors" and value == "CLOSED":
        item.departure = datetime.now(timezone.utc)
    if module == "packages" and value == "PICKED_UP":
        item.picked_up_at = datetime.now(timezone.utc)
    if module == "accounts" and item.role == "RESIDENT" and value == "INACTIVE" and item.resident:
        for link in item.resident.units:
            if link.ended_at is None:
                link.ended_at = datetime.now(timezone.utc)
    if module == "employees" and item.user:
        item.user.status = value
    db.commit()
    return {"data": {"id": item.id, "status": STATUS_LABEL.get(value, value)}}


@router.patch("/notifications/{record_id}/read")
def mark_notification_read(record_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    ensure_module("notifications", user, write=True)
    item = db.get(Notification, record_id)
    resident_can_read = item is not None and (
        item.recipient_id == user.id
        or (item.recipient_id is None and item.audience in {"Todos os moradores", "Moradores", "RESIDENT"})
    )
    if item is None or (not is_admin(user) and not resident_can_read):
        raise HTTPException(404, "Notificação não encontrada.")
    item.read_at = datetime.now(timezone.utc)
    db.commit()
    return {"data": serialize("notifications", item)}


@router.patch("/{module}/{record_id}")
def patch_module(module: str, record_id: str, body: dict[str, Any], user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, Any]:
    ensure_module(module, user, write=True)
    if not is_admin(user):
        raise HTTPException(403, "Apenas administradores podem editar registros neste endpoint.")
    item = db.get(MODULE_MODELS[module], record_id)
    if item is None:
        raise HTTPException(404, "Registro não encontrado.")
    if module == "accounts" and item.role == "SUPER_ADMIN":
        raise HTTPException(403, "A conta do administrador principal é protegida.")
    fields = {
        "accounts": {"name", "email"}, "blocks": {"name", "address", "description", "units_count"},
        "units": {"number", "status", "resident_id", "block_id"}, "employees": {"name", "email", "position", "phone", "password", "password_confirmation"},
        "residents": {"name", "email", "phone", "cpf"}, "spaces": {"name", "description", "capacity", "location"},
        "visitors": {"name", "kind", "unit_id"}, "packages": {"item", "recipient", "unit_id"},
        "maintenance": {"title", "description", "location", "unit_id"}, "vehicles": {"plate", "brand", "model", "color", "unit_id"},
        "notices": {"title", "body", "category"},
    }.get(module, set())
    unknown = set(body) - fields
    if unknown or not body:
        raise HTTPException(422, {"message": "Campos não editáveis ou vazio.", "fields": sorted(unknown)})
    if module == "units" and "resident_id" in body:
        set_unit_resident(db, item, body["resident_id"])
    if "unit_id" in body and body["unit_id"]:
        if db.get(Unit, body["unit_id"]) is None:
            raise HTTPException(404, "Unidade não encontrada.")
    if module in {"packages", "vehicles"} and body.get("unit_id") is None:
        raise HTTPException(422, "Este registro exige uma unidade.")
    employee_enrollment = module == "employees" and item.user is None and {"email", "password", "password_confirmation"}.issubset(body)
    if module == "employees" and item.user is not None and ({"password", "password_confirmation"} & set(body)):
        raise HTTPException(422, "Use a opção de redefinição de senha para este funcionário.")
    if module in {"accounts", "residents", "employees"} and "email" in body:
        normalized_email = str(body["email"]).strip().lower()
        account = item if module == "accounts" else item.user
        if module == "employees" and account is None and not employee_enrollment:
            raise HTTPException(422, "Este funcionário ainda não possui conta de acesso vinculada.")
        duplicate_query = select(User.id).where(func.lower(User.email) == normalized_email)
        if account is not None:
            duplicate_query = duplicate_query.where(User.id != account.id)
        duplicate = db.scalar(duplicate_query)
        if duplicate:
            raise HTTPException(409, "E-mail já cadastrado.")
        body["email"] = normalized_email
    if employee_enrollment:
        if len(str(body["password"])) < 8:
            raise HTTPException(422, "A senha deve ter pelo menos 8 caracteres.")
        if body["password"] != body["password_confirmation"]:
            raise HTTPException(422, "A confirmação da senha não confere.")
        item.user = User(name=item.name, email=body["email"], password_hash=hash_password(body["password"]), role="PORTER", status=item.status)
        db.add(item.user)
        body.pop("password", None)
        body.pop("password_confirmation", None)
    if module == "residents" and "cpf" in body:
        try:
            cpf = normalize_cpf(body["cpf"])
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
        for saved_cpf, saved_id in db.execute(select(Resident.cpf, Resident.id).where(Resident.id != item.id)):
            try:
                if saved_cpf and normalize_cpf(saved_cpf) == cpf:
                    raise HTTPException(409, "CPF já cadastrado.")
            except ValueError:
                continue
        body["cpf"] = cpf
    for key, value in body.items():
        if key == "resident_id":
            continue
        if module == "employees" and key == "name":
            item.name = value
            if item.user:
                item.user.name = value
            continue
        if module == "employees" and key == "email":
            item.user.email = value
            continue
        target = item.user if module == "residents" and key in {"name", "email"} else item
        attr = {"units": "units_count"}.get(key, key)
        if not hasattr(target, attr):
            raise HTTPException(422, f"Campo inválido: {key}.")
        setattr(target, attr, value)
    if module == "accounts" and "email" in body:
        item.email = item.email.lower()
    elif module in {"residents", "employees"} and "email" in body:
        item.user.email = item.user.email.lower()
    if module == "vehicles" and "plate" in body:
        item.plate = item.plate.upper()
    try:
        db.commit()
        db.refresh(item)
        db.expire_all()
        item = db.scalar(select(MODULE_MODELS[module]).where(MODULE_MODELS[module].id == record_id))
        return {"data": serialize(module, item)}
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Registro duplicado ou relação inválida.") from exc


@router.delete("/{module}/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_module(module: str, record_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> None:
    ensure_module(module, user, write=True)
    if user.role == "RESIDENT" and module == "notifications":
        item = db.get(Notification, record_id)
        if item is None or item.recipient_id != user.id:
            raise HTTPException(404, "Notificação não encontrada.")
        db.delete(item)
        db.commit()
        return None
    if not is_admin(user):
        raise HTTPException(403, "Apenas administradores podem remover registros.")
    item = db.get(MODULE_MODELS[module], record_id)
    if item is None:
        raise HTTPException(404, "Registro não encontrado.")
    if module == "accounts" and item.role == "SUPER_ADMIN":
        raise HTTPException(403, "A conta do administrador principal não pode ser removida ou desativada.")
    # Keep historical identity for primary directory entities; remove operational records.
    if module == "accounts" or module == "residents":
        target = item if module == "accounts" else item.user
        target.status = "INACTIVE"
        resident = target.resident
        if resident is not None:
            for link in resident.units:
                if link.ended_at is None:
                    link.ended_at = datetime.now(timezone.utc)
    elif module in {"blocks", "units", "employees", "spaces"}:
        item.status = "INACTIVE"
        if module == "employees" and item.user:
            item.user.status = "INACTIVE"
    else:
        db.delete(item)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Registro possui vínculos e não pode ser removido.") from exc
    return None
