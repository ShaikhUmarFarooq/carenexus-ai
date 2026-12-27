"""Profile revisions, internal review, private availability and restricted audit history."""

from alembic import op

revision = "0003_portals"
down_revision = "0002_auth"


def upgrade() -> None:
    op.execute("""
        ALTER TABLE carenexus.users
          ADD COLUMN clinic varchar(150),
          ADD COLUMN registration varchar(80),
          ADD COLUMN review varchar(16) NOT NULL DEFAULT 'pending',
          ADD COLUMN revision integer NOT NULL DEFAULT 1,
          ADD CONSTRAINT fee_range CHECK (fee BETWEEN 0 AND 1000000)
    """)
    # Refuse an unreconciled legacy flag instead of granting access or changing it.
    op.execute("""DO $$ BEGIN IF EXISTS (SELECT FROM carenexus.users WHERE verified)
        THEN RAISE EXCEPTION 'Review existing verification flags first'; END IF; END $$""")
    op.execute("""
        ALTER TABLE carenexus.users ADD CONSTRAINT review_state CHECK (
            review IN ('pending','approved','rejected','suspended')
            AND verified = (review='approved'))
    """)
    op.execute("""
        CREATE TABLE carenexus.slots (
          id uuid PRIMARY KEY,
          doctor_id uuid NOT NULL REFERENCES carenexus.users ON DELETE CASCADE,
          starts_at timestamptz NOT NULL, duration integer NOT NULL,
          UNIQUE(doctor_id, starts_at),
          CONSTRAINT slot_grid CHECK (duration=30 AND
            extract(minute FROM starts_at AT TIME ZONE 'UTC') IN (0,30)
            AND extract(second FROM starts_at AT TIME ZONE 'UTC')=0))
    """)
    op.create_index("ix_carenexus_slots_starts_at", "slots", ["starts_at"], schema="carenexus")
    op.execute("""
        CREATE TABLE carenexus.audit_events (
          id uuid PRIMARY KEY, actor uuid NOT NULL REFERENCES carenexus.users,
          subject uuid NOT NULL REFERENCES carenexus.users,
          action varchar(32) NOT NULL, reason varchar(48) NOT NULL, revision integer NOT NULL,
          created_at timestamptz NOT NULL)
    """)
    op.create_index(
        "ix_carenexus_audit_events_subject", "audit_events", ["subject"], schema="carenexus"
    )
    op.execute("""
        CREATE FUNCTION carenexus.keep_events() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'Audit history is append only'; END $$""")
    op.execute("""
        CREATE TRIGGER keep_events BEFORE UPDATE OR DELETE OR TRUNCATE ON carenexus.audit_events
        FOR EACH STATEMENT EXECUTE FUNCTION carenexus.keep_events()""")


def downgrade() -> None:
    op.execute(
        "LOCK TABLE carenexus.users, carenexus.audit_events, carenexus.slots "
        "IN ACCESS EXCLUSIVE MODE"
    )
    op.execute("""DO $$ BEGIN IF EXISTS (SELECT FROM carenexus.audit_events)
        OR EXISTS (SELECT FROM carenexus.slots)
        OR EXISTS (SELECT FROM carenexus.users WHERE clinic IS NOT NULL OR registration IS NOT NULL
            OR review <> 'pending' OR revision <> 1)
        THEN RAISE EXCEPTION 'Portal data exists'; END IF; END $$""")
    op.drop_table("audit_events", schema="carenexus")
    op.execute("DROP FUNCTION carenexus.keep_events()")
    op.drop_table("slots", schema="carenexus")
    op.execute("""ALTER TABLE carenexus.users DROP CONSTRAINT review_state,
        DROP CONSTRAINT fee_range, DROP COLUMN clinic, DROP COLUMN registration,
        DROP COLUMN review, DROP COLUMN revision""")
