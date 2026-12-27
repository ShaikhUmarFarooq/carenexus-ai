# CN-011 release runbook

**Decision** — Local synthetic demonstrations can proceed. Keep public traffic disabled. No infrastructure has been provisioned.

## Local production rehearsal

From the root with Docker Compose (tested on v5.8.1 with `!reset` support), OpenSSL supporting `-addext` and the [backend environment](../README.md#verify-the-build) installed, run

```sh
backend/.venv/bin/python scripts/check_release.py
```

The [probe](../scripts/check_release.py) builds [base Compose](../compose.yaml) plus the [release override](../compose.release.yaml) under a random project name. It generates temporary secrets, a local certificate and a loopback TLS proxy for preview.example.test. It checks port isolation, migration head, readiness, registration, foreign Origin denial, secure session flags, role denial, logout and a worker tick. It removes its own stack and volume on exit. No public DNS, external certificate, ingress service or live model is involved.

## Recommended deployment after authorization

1. Use a private container network on a Linux host or equivalent long-running container platform. Run the Next.js production server, FastAPI/Uvicorn and the Python reminder process separately. Keep PostgreSQL 17 on persistent encrypted storage. The Compose volume is `postgres_data`. Arrange protected backups and rehearse restoration to an isolated instance.
2. Separate database provisioning, migration and runtime privileges. **Do not expose the rehearsal configuration as-is.** Compose uses the database bootstrap user and runs migrations at API startup. For a hosted environment, use a one-off privileged migration job and override the API command to run only Uvicorn. Give the runtime role only required schema access and DML. Test permissions against the full suite, including immutable history and worker processing.
3. Supply settings through the host secret store. Use a fresh database password and a separate `openssl rand -hex 32` worker token. Never check in resolved Compose output. Restrict operator access to Docker and logs.

| Service | Required configuration |
| --- | --- |
| API | `PRODUCTION=true`, `COOKIE_SECURE=true`, `PUBLIC_ORIGIN=https://care.example.test` replaced by the actual canonical origin without path or trailing slash, `DATABASE_URL` using postgresql+psycopg, `WORKER_TOKEN`. Require verified TLS for a remote database. |
| Web | Same `PUBLIC_ORIGIN`, private `API_ORIGIN=http://backend:8000`. Only the host proxy should reach the loopback frontend port. |
| Worker | Same `WORKER_TOKEN`, private DNS name backend on port 8000. No database URL or browser credentials. Isolate that network and secure cross-host transport. |
| Optional model | Leave `LLM_ENDPOINT`, `LLM_MODEL` and `LLM_KEY` blank for deterministic operation. Follow [model configuration](../README.md#model-configuration) only with an authorized provider. Production requires HTTPS when enabled. |

4. Validate the environment with `docker compose -f compose.yaml -f compose.release.yaml config --quiet` for the rehearsal layout. Build locked images, snapshot the database, then run `alembic upgrade head` and `alembic current --check-heads` against the target. Expect `0007_limits`. Start API, worker and web. Check private `/api/v1/health/live`, web `/api/v1/health/ready` and repeated private tick responses of 204. Alert on missing ticks, worker exits and backlog. Restart under supervision after resolving repeated failures.
5. Configure trusted HTTPS ingress with certificate renewal, canonical host enforcement, HTTP redirects, HSTS after TLS validation, request size and traffic limits, and no caching of private responses. Forward only to Next.js. Keep port 8000, PostgreSQL, internal ticks, API docs and test harnesses private. Avoid request body, cookie or query logging. Check login, denial, consent withdrawal, duplicate suppression and logout behind the actual proxy. Issue a synthetic release and scan its QR from a second device. Confirm the canonical origin, minimal status and separate PDF authorization before accepting traffic.
6. Keep judge accounts in the [isolated walkthrough](JUDGE_WALKTHROUGH.md). Production blocks demo seed commands. Provision named operators via the private interactive CLI only. Resolve account recovery, duplicate registration disclosure, abuse resistance, audit retention, privacy and incident response before public access. Use synthetic data exclusively.

If a check fails, close ingress and stop workers before rolling back compatible images. Restore the verified backup into a separate database if necessary and reconcile delivery state before restarting to prevent duplicate notifications. Never downgrade a live clinical database as a routine rollback. Restoration and public failover remain untested.

## Publishing capability

The available Codex Sites capability offers static assets and a Cloudflare Worker JavaScript fetch handler with HTTP access, D1 and R2. This build needs a Node server, Python ASGI process, PostgreSQL connections over TCP and a persistent Python polling process. The inspected runtime offers no matching full-stack container target. D1 cannot run the existing PostgreSQL migrations. Publishing a frontend alone would leave authentication and clinical workflows unavailable.
