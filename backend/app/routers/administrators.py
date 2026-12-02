from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user, hash_password
from app.database import get_db
from app.models import User
from app.schemas import AdminCreate, AdminUpdate, PasswordReset

router = APIRouter(tags=["administration"])


def _admin_summary(user: User) -> dict[str, object]:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "permission": "SUPER_ADMIN" if user.role == "SUPER_ADMIN" else "ADMIN",
        "status": "ACTIVE" if user.status == "ACTIVE" else "INACTIVE",
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def _require_super_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "SUPER_ADMIN":
        raise HTTPException(403, "Somente o administrador principal pode gerenciar administradores.")
    return user


@router.get("/admins")
def list_administrators(
    _user: User = Depends(_require_super_admin), db: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    rows = db.scalars(select(User).where(User.role == "ADMIN").order_by(User.name)).all()
    return {"data": [_admin_summary(row) for row in rows]}


@router.post("/admins", status_code=status.HTTP_201_CREATED)
def create_administrator(
    payload: AdminCreate, _user: User = Depends(_require_super_admin), db: Session = Depends(get_db),
) -> dict[str, dict[str, object]]:
    email = payload.email.strip().lower()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise HTTPException(409, "Este e-mail já está cadastrado.")
    account = User(
        name=payload.name.strip(), email=email, password_hash=hash_password(payload.password),
        role="ADMIN", status=payload.status,
    )
    db.add(account)
    try:
        db.commit()
        db.refresh(account)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Este e-mail já está cadastrado.") from exc
    return {"data": _admin_summary(account)}


@router.patch("/admins/{user_id}")
def update_administrator(
    user_id: str, payload: AdminUpdate, _user: User = Depends(_require_super_admin), db: Session = Depends(get_db),
) -> dict[str, dict[str, object]]:
    account = db.get(User, user_id)
    if account is None or account.role != "ADMIN":
        raise HTTPException(404, "Administrador não encontrado.")
    fields = payload.model_dump(exclude_unset=True, exclude_none=True)
    if "email" in fields:
        fields["email"] = fields["email"].strip().lower()
        duplicate = db.scalar(select(User.id).where(func.lower(User.email) == fields["email"], User.id != account.id))
        if duplicate:
            raise HTTPException(409, "Este e-mail já está cadastrado.")
    for key, value in fields.items():
        setattr(account, key, value)
    try:
        db.commit()
        db.refresh(account)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Não foi possível atualizar este administrador.") from exc
    return {"data": _admin_summary(account)}


@router.post("/admins/{user_id}/reset-password")
def reset_administrator_password(
    user_id: str, payload: PasswordReset, _user: User = Depends(_require_super_admin), db: Session = Depends(get_db),
) -> dict[str, str]:
    account = db.get(User, user_id)
    if account is None or account.role != "ADMIN":
        raise HTTPException(404, "Administrador não encontrado.")
    account.password_hash = hash_password(payload.password)
    account.password_changed_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Senha do administrador redefinida com sucesso."}


@router.post("/users/{user_id}/reset-password")
def reset_user_password(
    user_id: str,
    payload: PasswordReset,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    if actor.role not in {"ADMIN", "SUPER_ADMIN"}:
        raise HTTPException(403, "Apenas administradores podem redefinir senhas.")
    account = db.get(User, user_id)
    if account is None or account.role not in {"RESIDENT", "PORTER"}:
        raise HTTPException(404, "Morador ou funcionário com acesso não encontrado.")
    account.password_hash = hash_password(payload.password)
    account.password_changed_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Senha redefinida com sucesso."}
