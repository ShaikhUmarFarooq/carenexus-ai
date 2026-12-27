"""Establish the application namespace without creating clinical tables."""

from alembic import op
from sqlalchemy.schema import CreateSchema, DropSchema

revision = "0001_application_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(CreateSchema("carenexus"))


def downgrade() -> None:
    # PostgreSQL will refuse to drop a nonempty schema. Never cascade into user data.
    op.execute(DropSchema("carenexus", cascade=False))
