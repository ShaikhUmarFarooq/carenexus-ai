"""IST occurrences are durable jobs. Delivery and patient reports are independent."""

from alembic import op

revision = "0006_adherence"
down_revision = "0005_records"


def upgrade():
    op.execute("""CREATE TABLE carenexus.reminder_settings(
      patient uuid PRIMARY KEY REFERENCES carenexus.users, consent boolean NOT NULL,
      enabled boolean NOT NULL CHECK(NOT enabled OR consent), changed timestamptz NOT NULL)""")
    op.execute("""CREATE TABLE carenexus.doses(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), release uuid NOT NULL,
      position int NOT NULL, due timestamptz NOT NULL, cancelled boolean NOT NULL DEFAULT false,
      report text CHECK(report IN ('taken','missed','skipped')), reported timestamptz,
      outcome text CHECK(outcome IN ('delivered','suppressed')),
      CHECK ((report IS NULL)=(reported IS NULL)), UNIQUE(release,position,due),
      FOREIGN KEY(release,position) REFERENCES carenexus.medication_schedules)""")
    op.execute("CREATE INDEX due_jobs ON carenexus.doses(due) WHERE outcome IS NULL")
    op.execute("""CREATE TABLE carenexus.notices(
      dose uuid PRIMARY KEY REFERENCES carenexus.doses, delivered timestamptz NOT NULL,
      seen boolean NOT NULL DEFAULT false)""")
    op.execute("""CREATE FUNCTION carenexus.make_doses(s carenexus.medication_schedules)
      RETURNS void LANGUAGE sql AS $$
      INSERT INTO carenexus.doses(release,position,due)
      SELECT s.release,s.position,(s.starts+i+t::time) AT TIME ZONE 'Asia/Kolkata'
      FROM generate_series(0,s.ends-s.starts) i, jsonb_array_elements_text(s.times_ist) t
      ON CONFLICT DO NOTHING
      $$""")
    op.execute("""CREATE FUNCTION carenexus.on_schedule() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN PERFORM carenexus.make_doses(NEW); RETURN NEW; END $$""")
    op.execute("""CREATE TRIGGER create_jobs AFTER INSERT ON carenexus.medication_schedules
        FOR EACH ROW EXECUTE FUNCTION carenexus.on_schedule()""")
    op.execute("SELECT carenexus.make_doses(s) FROM carenexus.medication_schedules s")
    op.execute("CREATE INDEX event_rate ON carenexus.clinical_events(actor,created)")


def downgrade():
    op.execute("""LOCK TABLE carenexus.medication_schedules,carenexus.doses,
        carenexus.notices,carenexus.reminder_settings IN ACCESS EXCLUSIVE MODE""")
    op.execute("""DO $$ BEGIN IF EXISTS(SELECT FROM carenexus.reminder_settings)
        OR EXISTS(SELECT FROM carenexus.doses WHERE reported IS NOT NULL OR cancelled
                    OR outcome='delivered') OR EXISTS(SELECT FROM carenexus.notices)
        THEN RAISE EXCEPTION 'Adherence data exists'; END IF; END $$""")
    op.execute("DROP INDEX carenexus.event_rate")
    op.execute("DROP TRIGGER create_jobs ON carenexus.medication_schedules")
    op.execute("DROP FUNCTION carenexus.on_schedule()")
    op.execute("DROP FUNCTION carenexus.make_doses(carenexus.medication_schedules)")
    for table in ("notices", "doses", "reminder_settings"):
        op.drop_table(table, schema="carenexus")
