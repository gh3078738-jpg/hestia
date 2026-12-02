"""employee accounts and bootstrap marker

Revision ID: 4e9d2a1f7b30
Revises: c7449cfffa7c
Create Date: 2026-11-03
"""
from __future__ import annotations

import re
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "4e9d2a1f7b30"
down_revision: Union[str, None] = "c7449cfffa7c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Nullable linkage preserves existing employee records without inventing credentials.
    with op.batch_alter_table("Employee", recreate="always") as batch:
        batch.add_column(sa.Column("userId", sa.String(length=36), nullable=True))
        batch.create_foreign_key("fk_employee_user", "User", ["userId"], ["id"], ondelete="SET NULL")
        batch.create_index("uq_employee_user", ["userId"], unique=True)
    op.add_column("User", sa.Column("passwordChangedAt", sa.DateTime(timezone=True), nullable=True))
    op.create_table(
        "SystemSetting",
        sa.Column("key", sa.String(length=100), primary_key=True),
        sa.Column("value", sa.Text(), nullable=False),
    )
    connection = op.get_bind()
    for resident_id, cpf in connection.execute(sa.text('SELECT id, cpf FROM "Resident" WHERE cpf IS NOT NULL')):
        digits = re.sub(r"\D", "", cpf or "")
        if len(digits) == 11:
            connection.execute(sa.text('UPDATE "Resident" SET cpf = :cpf WHERE id = :id'), {"cpf": digits, "id": resident_id})
    duplicates = connection.execute(sa.text('SELECT cpf FROM "Resident" WHERE cpf IS NOT NULL AND trim(cpf) != "" GROUP BY cpf HAVING count(*) > 1 LIMIT 1')).first()
    if duplicates is None:
        op.create_index("uq_resident_cpf", "Resident", ["cpf"], unique=True, sqlite_where=sa.text('cpf IS NOT NULL AND trim(cpf) != ""'))


def downgrade() -> None:
    # Deliberately leaves account records intact; only removes the optional linkage.
    op.drop_table("SystemSetting")
    indexes = {index["name"] for index in sa.inspect(op.get_bind()).get_indexes("Resident")}
    if "uq_resident_cpf" in indexes:
        op.drop_index("uq_resident_cpf", table_name="Resident")
    with op.batch_alter_table("Employee", recreate="always") as batch:
        batch.drop_index("uq_employee_user")
        batch.drop_constraint("fk_employee_user", type_="foreignkey")
        batch.drop_column("userId")
    op.drop_column("User", "passwordChangedAt")
