"""Public opt-in, capacity constraints, durable appointment details and private feedback."""

from alembic import op

revision = "0004_visits"
down_revision = "0003_portals"


def upgrade() -> None:
    op.execute("ALTER TABLE carenexus.users ADD address varchar(200), ADD listing uuid UNIQUE")
    op.execute("ALTER TABLE carenexus.slots ADD published boolean NOT NULL DEFAULT false")
    op.execute("""
        CREATE TABLE carenexus.appointments (
            id uuid PRIMARY KEY,
            slot_id uuid REFERENCES carenexus.slots ON DELETE SET NULL,
            doctor_id uuid NOT NULL REFERENCES carenexus.users,
            patient_id uuid NOT NULL REFERENCES carenexus.users,
            starts_at timestamptz NOT NULL, created_at timestamptz NOT NULL,
            fee integer NOT NULL CHECK (fee BETWEEN 0 AND 1000000),
            doctor_name varchar(120) NOT NULL, clinic varchar(150) NOT NULL,
            address varchar(420) NOT NULL,
            status varchar(20) NOT NULL CHECK (
                status IN ('confirmed','completed','cancelled','no_show')),
            CHECK (patient_id <> doctor_id), CHECK (status <> 'confirmed' OR slot_id IS NOT NULL)
        )""")
    for role in ("doctor", "patient"):
        op.create_index(
            "ix_carenexus_appointments_" + role + "_id",
            "appointments",
            [role + "_id"],
            schema="carenexus",
        )
    for name, cols in [
        ("active_slot", "slot_id"),
        ("patient_time", "patient_id,starts_at"),
        ("doctor_time", "doctor_id,starts_at"),
    ]:
        op.execute(
            f"CREATE UNIQUE INDEX uq_{name} ON carenexus.appointments ({cols}) "
            "WHERE status='confirmed'"
        )
    op.execute("""
        CREATE FUNCTION carenexus.check_visit() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF TG_OP='INSERT' AND NEW.status <> 'confirmed' THEN
            RAISE EXCEPTION 'Invalid initial state';
          END IF;
          IF TG_OP='UPDATE' THEN
            IF OLD.status <> 'confirmed' THEN
              IF NEW.slot_id IS NULL AND (to_jsonb(NEW)-'slot_id')=(to_jsonb(OLD)-'slot_id')
                THEN RETURN NEW; END IF;
              RAISE EXCEPTION 'Final appointment';
            END IF;
            IF (OLD.patient_id,OLD.doctor_id,OLD.fee) <>
                (NEW.patient_id,NEW.doctor_id,NEW.fee) THEN
              RAISE EXCEPTION 'Immutable booking terms';
            END IF;
          END IF;
          IF NEW.status='confirmed' AND NOT EXISTS (
            SELECT FROM carenexus.slots s JOIN carenexus.users d ON d.id=s.doctor_id
            JOIN carenexus.users p ON p.id=NEW.patient_id
            WHERE s.id=NEW.slot_id AND s.doctor_id=NEW.doctor_id AND s.starts_at=NEW.starts_at
              AND s.published AND s.starts_at>clock_timestamp()
              AND d.active AND d.verified AND d.role='doctor' AND d.listing IS NOT NULL
              AND d.fee=NEW.fee AND p.active AND p.role='patient'
          ) THEN RAISE EXCEPTION 'Unavailable' USING ERRCODE='23514'; END IF;
          RETURN NEW;
        END $$""")
    op.execute("""CREATE TRIGGER check_visit BEFORE INSERT OR UPDATE ON carenexus.appointments
        FOR EACH ROW EXECUTE FUNCTION carenexus.check_visit()""")
    op.execute("""CREATE TABLE carenexus.reviews (
        appointment_id uuid PRIMARY KEY REFERENCES carenexus.appointments,
        rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
        feedback varchar(300) NOT NULL, created_at timestamptz NOT NULL)""")
    op.execute("""CREATE FUNCTION carenexus.check_review() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NOT EXISTS (SELECT FROM carenexus.appointments WHERE id=NEW.appointment_id
                         AND status='completed') THEN RAISE EXCEPTION 'Incomplete visit'; END IF;
          RETURN NEW;
        END $$""")
    op.execute("""CREATE TRIGGER check_review BEFORE INSERT ON carenexus.reviews
        FOR EACH ROW EXECUTE FUNCTION carenexus.check_review()""")
    op.execute("""CREATE TRIGGER keep_reviews BEFORE UPDATE OR DELETE OR TRUNCATE
        ON carenexus.reviews FOR EACH STATEMENT EXECUTE FUNCTION carenexus.keep_events()""")


def downgrade() -> None:
    op.execute("""LOCK TABLE carenexus.users,carenexus.slots,carenexus.appointments,
               carenexus.reviews IN ACCESS EXCLUSIVE MODE""")
    op.execute("""DO $$ BEGIN IF EXISTS (SELECT FROM carenexus.appointments)
        OR EXISTS (SELECT FROM carenexus.users WHERE listing IS NOT NULL OR address IS NOT NULL)
        OR EXISTS (SELECT FROM carenexus.slots WHERE published)
        THEN RAISE EXCEPTION 'Visit data exists'; END IF; END $$""")
    for table in ("reviews", "appointments"):
        op.drop_table(table, schema="carenexus")
    op.execute("DROP FUNCTION carenexus.check_review()")
    op.execute("DROP FUNCTION carenexus.check_visit()")
    op.execute("ALTER TABLE carenexus.slots DROP COLUMN published")
    op.execute("ALTER TABLE carenexus.users DROP COLUMN listing, DROP COLUMN address")
