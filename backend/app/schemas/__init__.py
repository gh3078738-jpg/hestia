from __future__ import annotations

from datetime import date
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


def normalize_cpf(value: str | None) -> str | None:
    if not isinstance(value, str) or not re.fullmatch(r"(?:[0-9]{11}|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2})", value.strip()):
        raise ValueError("Informe um CPF com 11 dígitos no formato 000.000.000-00.")
    return re.sub(r"[^0-9]", "", value)


def validate_email_address(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = value.strip().lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", normalized):
        raise ValueError("Informe um e-mail válido.")
    return normalized


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class LoginInput(InputModel):
    email: str = Field(min_length=3, max_length=254, description="E-mail ou nome de usuário")
    password: str = Field(min_length=1, max_length=256)


class PasswordPair(InputModel):
    password: str = Field(min_length=8, max_length=256)
    password_confirmation: str = Field(min_length=8, max_length=256)

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.password_confirmation:
            raise ValueError("A confirmação da senha não confere.")
        return self


class AccountCreate(InputModel):
    name: str = Field(min_length=1, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=256)
    password_confirmation: str = Field(min_length=8, max_length=256)
    role: Literal["PORTER"]
    status: Literal["ACTIVE", "INACTIVE"] = "ACTIVE"

    @field_validator("email")
    @classmethod
    def email_format(cls, value: str) -> str:
        return validate_email_address(value) or ""

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.password_confirmation:
            raise ValueError("A confirmação da senha não confere.")
        return self


class AdminCreate(InputModel):
    name: str = Field(min_length=1, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=256)
    password_confirmation: str = Field(min_length=8, max_length=256)
    status: Literal["ACTIVE", "INACTIVE"] = "ACTIVE"

    @field_validator("email")
    @classmethod
    def email_format(cls, value: str) -> str:
        return validate_email_address(value) or ""

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.password_confirmation:
            raise ValueError("A confirmação da senha não confere.")
        return self


class AdminUpdate(InputModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    email: str | None = Field(default=None, min_length=3, max_length=254)
    status: Literal["ACTIVE", "INACTIVE"] | None = None

    @field_validator("email")
    @classmethod
    def email_format(cls, value: str | None) -> str | None:
        return validate_email_address(value)


class BlockCreate(InputModel):
    name: str = Field(min_length=1, max_length=120)
    address: str | None = Field(default=None, max_length=255)
    description: str | None = None
    units: int = Field(default=0, ge=0, le=10000)


class UnitCreate(InputModel):
    number: str = Field(min_length=1, max_length=40)
    block_id: str | None = None
    block: str | None = None
    resident_id: str | None = None
    status: Literal["ACTIVE", "INACTIVE"] = "ACTIVE"


class EmployeeCreate(InputModel):
    name: str = Field(min_length=1, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    position: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=40)
    password: str = Field(min_length=8, max_length=256)
    password_confirmation: str = Field(min_length=8, max_length=256)
    status: Literal["ACTIVE", "INACTIVE"] = "ACTIVE"

    @field_validator("email")
    @classmethod
    def email_format(cls, value: str) -> str:
        return validate_email_address(value) or ""

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.password_confirmation:
            raise ValueError("A confirmação da senha não confere.")
        return self


class ResidentCreate(InputModel):
    name: str = Field(min_length=1, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=256)
    password_confirmation: str = Field(min_length=8, max_length=256)
    phone: str | None = Field(default=None, max_length=40)
    cpf: str = Field(min_length=11, max_length=20)
    unit_id: str | None = None
    is_owner: bool = False

    @field_validator("email")
    @classmethod
    def email_format(cls, value: str) -> str:
        return validate_email_address(value) or ""

    @field_validator("cpf")
    @classmethod
    def valid_cpf(cls, value: str) -> str:
        return normalize_cpf(value) or ""

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.password_confirmation:
            raise ValueError("A confirmação da senha não confere.")
        return self


class PasswordReset(InputModel):
    password: str = Field(min_length=8, max_length=256)
    password_confirmation: str = Field(min_length=8, max_length=256)

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.password_confirmation:
            raise ValueError("A confirmação da senha não confere.")
        return self


class SelfPasswordChange(InputModel):
    current_password: str = Field(min_length=1, max_length=256)
    password: str = Field(min_length=8, max_length=256)
    password_confirmation: str = Field(min_length=8, max_length=256)

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.password_confirmation:
            raise ValueError("A confirmação da senha não confere.")
        return self


class SpaceCreate(InputModel):
    name: str = Field(min_length=1, max_length=160)
    description: str | None = None
    capacity: int | None = Field(default=None, ge=1, le=10000)
    location: str | None = Field(default=None, max_length=255)
    status: Literal["ACTIVE", "INACTIVE"] = "ACTIVE"


class ReservationCreate(InputModel):
    space_id: str | None = None
    space: str | None = None
    unit_id: str | None = None
    date: date
    start_time: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    end_time: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    time: str | None = None
    resident_id: str | None = None
    status: Literal["CONFIRMED", "PENDING"] = "CONFIRMED"


class VisitorCreate(InputModel):
    name: str = Field(min_length=1, max_length=160)
    kind: str = Field(default="Visitante", min_length=1, max_length=80)
    unit_id: str | None = None


class PackageCreate(InputModel):
    item: str = Field(min_length=1, max_length=255)
    unit_id: str
    recipient: str | None = Field(default=None, max_length=160)


class MaintenanceCreate(InputModel):
    title: str = Field(min_length=1, max_length=180)
    description: str = Field(min_length=1)
    unit_id: str | None = None
    location: str | None = Field(default=None, max_length=255)


class VehicleCreate(InputModel):
    plate: str = Field(min_length=5, max_length=12)
    brand: str | None = Field(default=None, max_length=100)
    model: str | None = Field(default=None, max_length=100)
    color: str | None = Field(default=None, max_length=60)
    unit_id: str | None = None


class NoticeCreate(InputModel):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1)
    category: str = Field(default="Informativo", min_length=1, max_length=80)
    status: Literal["DRAFT", "PUBLISHED"] = "DRAFT"


class NotificationCreate(InputModel):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1)
    audience: str = Field(default="Todos os moradores", min_length=1, max_length=200)
    recipient_id: str | None = None


class StatusUpdate(InputModel):
    status: str = Field(min_length=1, max_length=30)


class GenericPatch(InputModel):
    model_config = ConfigDict(extra="allow", str_strip_whitespace=True)
