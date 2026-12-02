from __future__ import annotations

from datetime import date, datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def new_id() -> str:
    return uuid4().hex


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "User"
    __table_args__ = (Index("ix_user_role_status", "role", "status"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(254), nullable=False, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column("passwordHash", String(255), nullable=False)
    password_changed_at: Mapped[datetime | None] = mapped_column("passwordChangedAt", DateTime(timezone=True))
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    updated_at: Mapped[datetime] = mapped_column("updatedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp(), onupdate=func.current_timestamp())

    resident: Mapped[Resident | None] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    notifications: Mapped[list[Notification]] = relationship(back_populates="recipient", foreign_keys="Notification.recipient_id")
    reservations: Mapped[list[Reservation]] = relationship(back_populates="resident", foreign_keys="Reservation.resident_id")
    notices: Mapped[list[Notice]] = relationship(back_populates="author", foreign_keys="Notice.author_id")


class Block(Base):
    __tablename__ = "Block"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    address: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    units_count: Mapped[int] = mapped_column("unitsCount", Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    updated_at: Mapped[datetime] = mapped_column("updatedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp(), onupdate=func.current_timestamp())

    units: Mapped[list[Unit]] = relationship(back_populates="block")


class Unit(Base):
    __tablename__ = "Unit"
    __table_args__ = (
        UniqueConstraint("blockId", "number", name="uq_unit_block_number"),
        Index("ix_unit_block_status", "blockId", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    number: Mapped[str] = mapped_column(String(40), nullable=False)
    block_id: Mapped[str] = mapped_column("blockId", ForeignKey("Block.id"), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")

    block: Mapped[Block] = relationship(back_populates="units")
    residents: Mapped[list[ResidentUnit]] = relationship(back_populates="unit", cascade="all, delete-orphan")
    vehicles: Mapped[list[Vehicle]] = relationship(back_populates="unit", cascade="all, delete-orphan")
    reservations: Mapped[list[Reservation]] = relationship(back_populates="unit")
    packages: Mapped[list[Package]] = relationship(back_populates="unit")
    visitors: Mapped[list[VisitorAccess]] = relationship(back_populates="unit")
    maintenances: Mapped[list[Maintenance]] = relationship(back_populates="unit")


class Resident(Base):
    __tablename__ = "Resident"
    __table_args__ = (Index("uq_resident_cpf", "cpf", unique=True, sqlite_where=text('cpf IS NOT NULL AND trim(cpf) != ""')) ,)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column("userId", ForeignKey("User.id", ondelete="CASCADE"), nullable=False, unique=True)
    cpf: Mapped[str | None] = mapped_column(String(20))
    phone: Mapped[str | None] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    updated_at: Mapped[datetime] = mapped_column("updatedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp(), onupdate=func.current_timestamp())

    user: Mapped[User] = relationship(back_populates="resident")
    units: Mapped[list[ResidentUnit]] = relationship(back_populates="resident", cascade="all, delete-orphan")


class ResidentUnit(Base):
    __tablename__ = "ResidentUnit"
    __table_args__ = (Index("ix_resident_unit_ended", "unitId", "endedAt"),)

    resident_id: Mapped[str] = mapped_column("residentId", ForeignKey("Resident.id", ondelete="CASCADE"), primary_key=True)
    unit_id: Mapped[str] = mapped_column("unitId", ForeignKey("Unit.id", ondelete="CASCADE"), primary_key=True)
    is_owner: Mapped[bool] = mapped_column("isOwner", Boolean, nullable=False, default=False)
    started_at: Mapped[datetime] = mapped_column("startedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    ended_at: Mapped[datetime | None] = mapped_column("endedAt", DateTime(timezone=True))

    resident: Mapped[Resident] = relationship(back_populates="units")
    unit: Mapped[Unit] = relationship(back_populates="residents")


class Employee(Base):
    __tablename__ = "Employee"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str | None] = mapped_column("userId", ForeignKey("User.id", ondelete="SET NULL"), unique=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    position: Mapped[str | None] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    updated_at: Mapped[datetime] = mapped_column("updatedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp(), onupdate=func.current_timestamp())
    user: Mapped[User | None] = relationship()


class SystemSetting(Base):
    __tablename__ = "SystemSetting"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    value: Mapped[str] = mapped_column(Text, nullable=False)


class Space(Base):
    __tablename__ = "Space"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(160), nullable=False, unique=True)
    description: Mapped[str | None] = mapped_column(Text)
    capacity: Mapped[int | None] = mapped_column(Integer)
    location: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")

    reservations: Mapped[list[Reservation]] = relationship(back_populates="space")


class Reservation(Base):
    __tablename__ = "Reservation"
    __table_args__ = (
        Index("ix_reservation_space_date_status", "spaceId", "date", "status"),
        Index("ix_reservation_unit_date", "unitId", "date"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    space_id: Mapped[str] = mapped_column("spaceId", ForeignKey("Space.id"), nullable=False)
    unit_id: Mapped[str] = mapped_column("unitId", ForeignKey("Unit.id"), nullable=False)
    resident_id: Mapped[str | None] = mapped_column("residentId", ForeignKey("User.id"))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[str] = mapped_column("startTime", String(5), nullable=False)
    end_time: Mapped[str] = mapped_column("endTime", String(5), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="CONFIRMED")
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    updated_at: Mapped[datetime] = mapped_column("updatedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp(), onupdate=func.current_timestamp())

    space: Mapped[Space] = relationship(back_populates="reservations")
    unit: Mapped[Unit] = relationship(back_populates="reservations")
    resident: Mapped[User | None] = relationship(back_populates="reservations", foreign_keys=[resident_id])


class VisitorAccess(Base):
    __tablename__ = "VisitorAccess"
    __table_args__ = (Index("ix_visitor_status_arrival", "status", "arrival"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    kind: Mapped[str] = mapped_column(String(80), nullable=False)
    unit_id: Mapped[str | None] = mapped_column("unitId", ForeignKey("Unit.id"))
    arrival: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    departure: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="IN_PROGRESS")
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())

    unit: Mapped[Unit | None] = relationship(back_populates="visitors")


class Package(Base):
    __tablename__ = "Package"
    __table_args__ = (Index("ix_package_unit_status", "unitId", "status"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    item: Mapped[str] = mapped_column(String(255), nullable=False)
    unit_id: Mapped[str] = mapped_column("unitId", ForeignKey("Unit.id"), nullable=False)
    recipient: Mapped[str | None] = mapped_column(String(160))
    received_at: Mapped[datetime] = mapped_column("receivedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    picked_up_at: Mapped[datetime | None] = mapped_column("pickedUpAt", DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="WAITING")

    unit: Mapped[Unit] = relationship(back_populates="packages")


class Maintenance(Base):
    __tablename__ = "Maintenance"
    __table_args__ = (Index("ix_maintenance_status_opened", "status", "openedAt"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    unit_id: Mapped[str | None] = mapped_column("unitId", ForeignKey("Unit.id"))
    location: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text, nullable=False)
    opened_at: Mapped[datetime] = mapped_column("openedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="OPEN")
    updated_at: Mapped[datetime] = mapped_column("updatedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp(), onupdate=func.current_timestamp())

    unit: Mapped[Unit | None] = relationship(back_populates="maintenances")


class Vehicle(Base):
    __tablename__ = "Vehicle"
    __table_args__ = (UniqueConstraint("plate", "unitId", name="uq_vehicle_plate_unit"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    plate: Mapped[str] = mapped_column(String(12), nullable=False)
    brand: Mapped[str | None] = mapped_column(String(100))
    model: Mapped[str | None] = mapped_column(String(100))
    color: Mapped[str | None] = mapped_column(String(60))
    unit_id: Mapped[str] = mapped_column("unitId", ForeignKey("Unit.id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())

    unit: Mapped[Unit] = relationship(back_populates="vehicles")


class Notice(Base):
    __tablename__ = "Notice"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="DRAFT")
    author_id: Mapped[str] = mapped_column("authorId", ForeignKey("User.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())
    updated_at: Mapped[datetime] = mapped_column("updatedAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp(), onupdate=func.current_timestamp())

    author: Mapped[User] = relationship(back_populates="notices", foreign_keys=[author_id])


class Notification(Base):
    __tablename__ = "Notification"
    __table_args__ = (Index("ix_notification_recipient_read", "recipientId", "readAt"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    audience: Mapped[str] = mapped_column(String(200), nullable=False)
    read_at: Mapped[datetime | None] = mapped_column("readAt", DateTime(timezone=True))
    recipient_id: Mapped[str | None] = mapped_column("recipientId", ForeignKey("User.id"))
    created_at: Mapped[datetime] = mapped_column("createdAt", DateTime(timezone=True), nullable=False, server_default=func.current_timestamp())

    recipient: Mapped[User | None] = relationship(back_populates="notifications", foreign_keys=[recipient_id])
