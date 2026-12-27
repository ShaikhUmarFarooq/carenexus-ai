"""Append-only consultation snapshots, releases, schedules, audit and scoped sharing."""

from alembic import op

revision = "0005_records"
down_revision = "0004_visits"
tables = (
    "clinical_drafts",
    "releases",
    "medication_schedules",
    "revocations",
    "clinical_events",
    "record_shares",
)


def upgrade():
    op.execute("""CREATE TABLE carenexus.clinical_drafts (
        id uuid PRIMARY KEY, visit uuid NOT NULL REFERENCES carenexus.appointments,
        revision int NOT NULL CHECK(revision>0), patient text NOT NULL, content jsonb NOT NULL,
        UNIQUE(visit,revision))""")
    op.execute("""CREATE TABLE carenexus.releases (
        id uuid PRIMARY KEY, draft uuid UNIQUE NOT NULL REFERENCES carenexus.clinical_drafts,
        token text UNIQUE NOT NULL, issued timestamptz NOT NULL)""")
    op.execute("""CREATE TABLE carenexus.medication_schedules (
        release uuid REFERENCES carenexus.releases, position int CHECK(position>=0),
        starts date NOT NULL, ends date NOT NULL CHECK(ends>=starts),
        times_ist jsonb NOT NULL CHECK(jsonb_array_length(times_ist) BETWEEN 1 AND 12),
        PRIMARY KEY(release,position))""")
    op.execute("""CREATE TABLE carenexus.revocations (
        release uuid PRIMARY KEY REFERENCES carenexus.releases, reason text NOT NULL)""")
    op.execute("""CREATE TABLE carenexus.clinical_events (
        id uuid PRIMARY KEY, actor uuid NOT NULL REFERENCES carenexus.users, action text NOT NULL,
        resource uuid, target uuid, created timestamptz NOT NULL)""")
    op.execute("""CREATE TABLE carenexus.record_shares (
        release uuid REFERENCES carenexus.releases, target uuid REFERENCES carenexus.appointments,
        slot uuid NOT NULL, active boolean NOT NULL, PRIMARY KEY(release,target))""")
    for table in tables[:-1]:
        op.execute(f"""CREATE TRIGGER preserve BEFORE UPDATE OR DELETE OR TRUNCATE
          ON carenexus.{table} FOR EACH STATEMENT EXECUTE FUNCTION carenexus.keep_events()""")


def downgrade():
    for table in reversed(tables):
        op.execute(f"LOCK TABLE carenexus.{table} IN ACCESS EXCLUSIVE MODE")
        op.execute(f"""DO $$ BEGIN IF EXISTS(SELECT FROM carenexus.{table})
                 THEN RAISE EXCEPTION 'Clinical data exists'; END IF; END $$""")
        op.drop_table(table, schema="carenexus")
