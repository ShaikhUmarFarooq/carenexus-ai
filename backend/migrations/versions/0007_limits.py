"""Short-lived authentication attempt counters shared across API processes."""

import sqlalchemy as sa
from alembic import op

revision = "0007_limits"
down_revision = "0006_adherence"


def upgrade():
    op.create_table(
        "auth_windows",
        sa.Column("bucket", sa.String(64), primary_key=True),
        sa.Column("expires", sa.DateTime(timezone=True), nullable=False, index=True),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.CheckConstraint("attempts>0"),
        schema="carenexus",
    )


def downgrade():
    # Discard only transient counters. Existing sessions remain intact.
    op.drop_table("auth_windows", schema="carenexus")
