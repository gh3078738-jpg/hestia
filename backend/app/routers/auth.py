from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.auth.dependencies import create_access_token, get_current_user, hash_password, verify_password
from app.database import get_db
from app.models import Resident, ResidentUnit, User
from app.schemas import LoginInput, SelfPasswordChange

router = APIRouter(prefix="/auth", tags=["authentication"])


def public_user(user: User, db: Session) -> dict[str, object]:
    result: dict[str, object] = {"id": user.id, "name": user.name, "email": user.email, "role": user.role}
    if user.role == "RESIDENT":
        resident = db.scalar(
            select(Resident)
            .options(selectinload(Resident.units).joinedload(ResidentUnit.unit))
            .where(Resident.user_id == user.id)
        )
        units = []
        if resident:
            units = [
                {"id": link.unit_id, "number": link.unit.number, "block_id": link.unit.block_id,
                 "block": link.unit.block.name if link.unit.block else ""}
                for link in resident.units if link.ended_at is None
            ]
        result["units"] = units
    return result


@router.post("/login")
def login(payload: LoginInput, db: Session = Depends(get_db)) -> dict[str, object]:
    identifier = payload.email.strip()
    user = db.scalar(select(User).where(or_(func.lower(User.email) == identifier.lower(), func.lower(User.name) == identifier.lower())))
    if user is None or user.status != "ACTIVE" or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciais inválidas.")
    return {
        "token": create_access_token(user),
        "token_type": "bearer",
        "expires_in": 60 * 60 * 8,
        "user": public_user(user, db),
    }


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, object]:
    return {"user": public_user(user, db)}


@router.post("/change-password")
def change_own_password(
    payload: SelfPasswordChange,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="A senha atual está incorreta.")
    if payload.current_password == payload.password:
        raise HTTPException(status_code=422, detail="A nova senha deve ser diferente da senha atual.")
    user.password_hash = hash_password(payload.password)
    user.password_changed_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Sua senha foi alterada com sucesso."}
