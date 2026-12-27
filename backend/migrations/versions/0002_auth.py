"""Accounts and revocable sessions in the existing application schema."""

import sqlalchemy as sa
from alembic import op

revision = "0002_auth"
down_revision = "0001_application_schema"


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("email", sa.String(320), nullable=False, unique=True, index=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("password_hash", sa.String(512), nullable=False),
        sa.Column("role", sa.String(7), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("active", sa.Boolean, nullable=False),
        sa.Column("verified", sa.Boolean, nullable=False),
        sa.Column("specialty", sa.String(100)),
        sa.Column("qualifications", sa.String(250)),
        sa.Column("location", sa.String(200)),
        sa.Column("fee", sa.Integer),
        sa.CheckConstraint("role IN ('patient','doctor','admin')", name="user_role"),
        sa.CheckConstraint("email = lower(trim(email))", name="canonical_email"),
        sa.CheckConstraint("NOT verified OR role = 'doctor'", name="doctor_only"),
        schema="carenexus",
    )
    op.create_table(
        "sessions",
        sa.Column("id", sa.Uuid, primary_key=True),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True, index=True),
        sa.Column(
            "user_id",
            sa.Uuid,
            sa.ForeignKey("carenexus.users.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("issued_role", sa.String(7), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False, index=True),
        sa.CheckConstraint("issued_role IN ('patient','doctor','admin')", name="issued_role"),
        sa.CheckConstraint("expires_at > created_at", name="positive_lifetime"),
        schema="carenexus",
    )

    # Also cover changes made directly by an operator outside the API.
    op.execute("""
        CREATE FUNCTION carenexus.revoke_sessions() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            DELETE FROM carenexus.sessions WHERE user_id = OLD.id;
            RETURN NEW;
        END $$""")
    op.execute("""
        CREATE TRIGGER revoke_sessions
        AFTER UPDATE ON carenexus.users FOR EACH ROW
        WHEN (OLD.active IS DISTINCT FROM NEW.active OR OLD.role IS DISTINCT FROM NEW.role
              OR OLD.verified IS DISTINCT FROM NEW.verified
              OR OLD.password_hash IS DISTINCT FROM NEW.password_hash)
        EXECUTE FUNCTION carenexus.revoke_sessions()""")


def downgrade() -> None:
    # Refuse to silently discard accounts during rollback.
    op.execute("LOCK TABLE carenexus.users IN ACCESS EXCLUSIVE MODE")
    op.execute("""DO $$ BEGIN IF EXISTS (SELECT FROM carenexus.users) THEN
        RAISE EXCEPTION 'Account data exists'; END IF; END $$""")
    op.execute("DROP TRIGGER revoke_sessions ON carenexus.users")
    op.execute("DROP FUNCTION carenexus.revoke_sessions()")
    op.drop_table("sessions", schema="carenexus")
    op.drop_table("users", schema="carenexus")
