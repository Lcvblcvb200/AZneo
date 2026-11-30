"""fix password reset id autoincrement

Revision ID: 1ce3f17405d3
Revises: 0bb44d548408
Create Date: 2026-11-30 18:18:55.420806

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1ce3f17405d3'
down_revision: Union[str, Sequence[str], None] = '0bb44d548408'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.execute("""
        CREATE SEQUENCE IF NOT EXISTS password_reset_tokens_id_reset_seq;

        SELECT setval(
            'password_reset_tokens_id_reset_seq',
            COALESCE(
                (SELECT MAX(id_reset) FROM password_reset_tokens),
                0
            ) + 1,
            false
        );

        ALTER TABLE password_reset_tokens
        ALTER COLUMN id_reset
        SET DEFAULT nextval('password_reset_tokens_id_reset_seq');

        ALTER SEQUENCE password_reset_tokens_id_reset_seq
        OWNED BY password_reset_tokens.id_reset;
    """)


def downgrade():
    op.execute("""
        ALTER TABLE password_reset_tokens
        ALTER COLUMN id_reset DROP DEFAULT;

        DROP SEQUENCE IF EXISTS password_reset_tokens_id_reset_seq;
    """)