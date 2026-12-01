
"""add user profile fields

Revision ID: c8d41a2f9b73
Revises: abc42cb5f6c0
Create Date: 2026-12-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c8d41a2f9b73"
down_revision: Union[str, Sequence[str], None] = "abc42cb5f6c0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("location", sa.String(length=150), nullable=True),
    )
    op.add_column(
        "users",
        sa.Column("availability", sa.String(length=255), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "availability")
    op.drop_column("users", "location")
