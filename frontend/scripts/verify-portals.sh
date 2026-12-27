#!/bin/sh
# Run from frontend after npm run build. Only this disposable DB receives the test admin.
set -eu
if [ "${1:-}" = "--demo" ]; then
  export JUDGE_DEMO=1
  shift
  set -- --headed "$@"
fi
cd ../backend
# Keep the rehearsal deterministic even if an operator configured a real provider.
export LLM_ENDPOINT="" LLM_KEY="" LLM_MODEL="" PRODUCTION=false
password=$(openssl rand -hex 24)
db=$(docker run --rm -d --tmpfs /var/lib/postgresql/data:rw -p 127.0.0.1:55438:5432 \
  -e POSTGRES_USER=portal -e POSTGRES_PASSWORD="$password" -e POSTGRES_DB=portal_test postgres:17-bookworm)
clock_dir=$(mktemp -d)
export PORTAL_CLOCK="$clock_dir/advance"
cleanup() {
  if [ -f "$PORTAL_CLOCK" ]; then unlink "$PORTAL_CLOCK"; fi
  rmdir "$clock_dir"
  if [ -n "${web:-}" ]; then kill "$web" 2>/dev/null || true; fi
  if [ -n "${api:-}" ]; then kill "$api" 2>/dev/null || true; fi
  docker stop "$db" >/dev/null
}
trap cleanup EXIT
for attempt in $(seq 1 30); do
  if docker exec "$db" pg_isready -q -h 127.0.0.1 -U portal -d portal_test; then break; fi
  sleep 1
done
export DATABASE_URL="postgresql+psycopg://portal:$password@127.0.0.1:55438/portal_test"
.venv/bin/alembic upgrade head
secret=$(openssl rand -hex 24)
export PORTAL_REVIEW_PASSWORD=$(openssl rand -hex 32)
PORTAL_TEST_PASSWORD="$secret" .venv/bin/python - <<'PY'
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.accounts import create_account, Registration
from app.models import Role
with Session(create_engine(os.environ["DATABASE_URL"],hide_parameters=True)) as db:
    for role,name in zip(Role,["River Example","Sage Example","Demo Review"],strict=True):
        create_account(db,Registration(name=name,email=f"{role}@example.test",
                       password=os.environ["PORTAL_REVIEW_PASSWORD" if role==Role.admin else "PORTAL_TEST_PASSWORD"]),role)
PY
export API_ORIGIN=http://127.0.0.1:8107 BASE_URL=http://127.0.0.1:3107
worker_token=$(openssl rand -hex 32)
review_secret="$PORTAL_REVIEW_PASSWORD"
unset PORTAL_REVIEW_PASSWORD
WORKER_TOKEN="$worker_token" PUBLIC_ORIGIN="$BASE_URL" COOKIE_SECURE=false .venv/bin/python -m uvicorn --app-dir tests portal_server:app --host 127.0.0.1 --port 8107 --no-access-log &
api=$!
unset DATABASE_URL
export PUBLIC_ORIGIN="$BASE_URL"
cd ../frontend
node_modules/.bin/next start --hostname 127.0.0.1 --port 3107 &
web=$!
curl -fs --retry 15 --retry-connrefused --retry-delay 1 "$BASE_URL/api/v1/health/ready" >/dev/null
kill -0 "$api"
kill -0 "$web"
PORTAL_REVIEW_PASSWORD="$review_secret" WORKER_TOKEN="$worker_token" PORTAL_TEST_PASSWORD="$secret" VISUAL=1 node_modules/.bin/playwright test portals.spec.ts "$@"
