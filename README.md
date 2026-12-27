# CareNexus AI

**Better care. Beyond the consultation.**

A booking, a prescription and a daily medication list often live in separate places. Patients have to reconstruct what happened. Doctors need a way to see relevant history without opening an entire chart.

CareNexus AI connects those steps through one visit. Patients find a practice and reserve an IST time. An administrator controls which synthetic doctors may publish slots. After the consultation, the doctor reviews the exact document before releasing it. Patients can share a selected record for another visit, check a document's status and opt into in-app reminders.

**Competition build · synthetic data only.** Internal review has no licensing authority. This GeeksforGeeks × OpenAI Build with Codex project has no clinical validation or certification.

[Two-minute judge walkthrough](docs/JUDGE_WALKTHROUGH.md) · [Release checklist](docs/RELEASE.md) · [Codex verification record](codex-evidence/lifecycle/CN-011-release.md)

| Find care | Review the consultation | Follow through |
| --- | --- | --- |
| ![Doctor directory](frontend/e2e/portals.spec.ts-snapshots/directory-1440-darwin.png) | ![Doctor approval](frontend/e2e/portals.spec.ts-snapshots/approval-1440-darwin.png) | ![Medication checklist](frontend/e2e/portals.spec.ts-snapshots/checklist-1440-darwin.png) |

[Public and identity screens](frontend/e2e/identity.spec.ts-snapshots/) · [Desktop, tablet and mobile journeys](frontend/e2e/portals.spec.ts-snapshots/). Pale masks hide changing dates, references and QR codes.

## How it works

```mermaid
flowchart LR
  Browser --> Web[Next.js same-origin relay]
  Web --> API[FastAPI modular monolith]
  API --> DB[(PostgreSQL 17)]
  Worker[Reminder worker] -->|Private authenticated tick| API
  API --> Graph[LangGraph safety and intent checks]
  Graph -.->|Optional intent only| Router[Chat completions adapter]
  Graph --> D[Doctor discovery]
  Graph --> P[Prescription explanation]
  Graph --> R[Reminder support]
  D & P & R --> Tools[Scoped read tools]
  Tools --> DB
```

- **Interface** uses TypeScript, Next.js App Router, Tailwind CSS, customized components, Motion, Lucide and TanStack Query.
- **Application** uses Python, FastAPI, Pydantic, SQLAlchemy and Alembic. PostgreSQL enforces booking integrity, stores immutable releases and coordinates reminder work.
- **Assistance** uses three constrained patient routes. A safety check can stop execution before any tool runs. The optional provider receives predefined cues and can select an allowed intent. Local code checks permissions and supplies facts. Patients confirm bookings and reminder changes separately. Only the doctor can approve a prescription.
- **Privacy** relies on Argon2id, 12-hour server sessions, CSRF checks and resource authorization. Public QR verification returns limited status information. A separate authenticated check protects PDF downloads. The worker receives no patient password or browser cookie.

## Verified locally

CN-011 passed 45 backend tests including 14 controlled graph and provider evaluations, 27 frontend unit tests, 17 regular browser checks, 24 visual-suite checks and 2 isolated portal tests. The portal journey compares 26 states at three widths. Lint, type checks, production build, migration head and an isolated HTTPS rehearsal passed. See [results and corrections](codex-evidence/lifecycle/CN-011-release.md) for scope and limitations.

No live inference was configured. No payments, independent license checks, Doctor Copilot or external reminder delivery. Public operation still requires deployment controls and independent review.

## Start locally

Run these commands in the repository root with Docker Desktop running and Compose supporting `up --wait` and `start --wait` (verified with v5.8.1). The first build downloads images and locked dependencies. The host needs no application runtime for this route. On macOS, if the Docker CLI is installed under your home directory but missing from the shell, run `export PATH="$HOME/.docker/bin:$PATH"`.

```sh
docker version
docker compose version
if [ ! -f .env ]; then
  (umask 077 && sed "s/replace_with_a_local_random_hex_value/$(openssl rand -hex 24)/" .env.example > .env)
fi
if ! grep -q '^WORKER_TOKEN=.' .env; then
  (umask 077 && printf '\nWORKER_TOKEN=%s\n' "$(openssl rand -hex 32)" >> .env)
fi
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
```

Open [CareNexus AI](http://127.0.0.1:3000). The first start initializes a named PostgreSQL volume and applies Alembic migrations before starting the API. Keep the generated local password in the ignored `.env`. Editing it later does not rotate the password in an initialized database. Use URL-safe database credentials. For port conflicts, change only the host ports in [the local configuration](.env.example) and adjust the URLs below. All three published ports bind to loopback.

| Check | Expected result |
| --- | --- |
| `curl -i http://127.0.0.1:8000/api/v1/health/live` | HTTP 200 and `{"status":"live"}` while the API runs, independent of database availability |
| `curl -i http://127.0.0.1:3000/api/v1/health/ready` | The frontend forwards the real readiness check. HTTP 200 and `{"status":"ready"}` after PostgreSQL answers, or 503 and `{"status":"unavailable"}` when the query fails |
| `docker compose exec -T backend alembic current --check-heads` | The database reports the migration head |

[System status](http://127.0.0.1:3000/status) checks on load, on refresh and every 30 seconds while active. **Unknown** means the browser could not verify database state. The **About this build** dialog links to both live JSON responses. Health responses are uncached. Use `docker compose logs --tail=30 backend` to diagnose a failed startup without printing resolved Compose secrets.

To stop and restart without deleting containers or the volume, use `docker compose stop` and `docker compose start --wait`. After a source change, repeat `docker compose up --build -d --wait`. The Compose preview runs a production build locally. For frontend hot reload, start only the database and API with `docker compose up -d --wait backend` and run `npm run dev` in the installed frontend workspace with port 3000 free.

## Authentication API

Use the [local FastAPI docs](http://127.0.0.1:8000/docs) or an HTTP client with a cookie jar. The website uses same-origin routes for health and authentication. [Choose a role](http://127.0.0.1:3000/register) or [log in](http://127.0.0.1:3000/login). Registration automatically attempts login. [Account](http://127.0.0.1:3000/account) shows the current identity and logout control. Newly registered doctors see verification pending. Use synthetic accounts.

| Path under `/api/v1/auth` | Request and result |
| --- | --- |
| `GET /csrf` | Keep the cookie and send the returned `csrf_token` in `X-CSRF-Token` on every POST. Fetch again after login or logout. |
| `POST /register/patient`, `POST /register/doctor` | Send JSON with `email`, `name` and `password` (12–128 characters). Returns 201 with account details. Duplicate email returns 409. Doctors start unverified. |
| `POST /login` | Send only `email` and `password`. Returns account details and rotates the session cookie. |
| `GET /me` | Returns the signed-in account or 401. |
| `POST /logout` | Revokes the current session and clears its cookie. Returns 204. |

Excessive login or registration attempts return 429 with Retry-After. Invalid fields return 422. Missing or incorrect CSRF tokens on otherwise valid writes return 403. Secure cookies default on. Only the local HTTP Compose preview disables them. For host development on loopback HTTP set `COOKIE_SECURE=false` in `backend/.env`.

Run `docker compose exec backend python -m app.create_admin` in a trusted terminal to create a new administrator. The command prompts for a name, email and hidden password with confirmation. It refuses existing addresses. There is no default account or public administrator registration.

## Local portal demo

Use the default Compose database on loopback. Choose fresh synthetic credentials and keep the administrator password separate. Run these interactive commands from the repository root.

```sh
docker compose exec backend python -m app.seed_demo --local-demo
docker compose exec backend python -m app.create_admin
```

The first command prompts for a demo password shared only by the new patient and doctor and prints two generated example.test addresses. It requires an interactive terminal and the default local database name. The second creates a separate administrator with a new address and hidden password. Neither command promotes existing users. Use [login](http://127.0.0.1:3000/login) and choose **Dashboard** from the account screen. Use separate browser profiles or log out between roles.

- [Patient](http://127.0.0.1:3000/portal/patient) can change name and city and end other sessions. Use Appointments for upcoming visits, history and reviews. Open Medical history for released records and sharing controls.
- [Doctor](http://127.0.0.1:3000/portal/doctor) can submit a practice profile and view internal review status. The seeded doctor already has a pending submission. Approval enables publishing 30-minute slots in IST within the next year. Fees are whole rupees.
- [Administrator](http://127.0.0.1:3000/portal/admin) can inspect a submitted profile, choose an action and reason, and confirm the decision. Filter by Approved to suspend, or Suspended to reopen. Account access can be disabled or restored for non-administrators. Internal approval does not validate a medical license.

Changes to approval or account access end existing sessions for the affected account. Log back in after approval. Resolve confirmed appointments before resubmitting an approved profile. Resubmission resets review and clears availability. Suspension or disabling cancels open appointments and removes affected doctor slots.

## Discover and book

[Find a doctor](http://127.0.0.1:3000/doctors) by name, specialty, city or clinic. Filter by date, fee or open slots. A signed-in patient chooses a time, reviews the details and confirms once. [Appointments](http://127.0.0.1:3000/appointments) shows the booking reference, fee and status. Patients can move a visit to another open time with the same doctor. Patients and approved doctors can cancel before the start. All times are IST. No payment is collected.

For a fresh default Compose database, optionally run `docker compose exec backend python -m app.demo_directory --local-demo` once. This creates four fictional practices, publishes 28 slots per practice over the next four weeks and disables its temporary synthetic administrator. Credentials are random and discarded. The command refuses to repeat. These fixtures are for discovery and patient booking. Use the interactive pair and administrator above to control all three roles yourself.

From a doctor account, obtain approval and sign in again. Choose Availability and publish a slot to list the approved profile. Previously private slots remain private until explicitly published. Use Appointments for the daily view. Completion opens at the start, no-show at the end of the 30-minute window. A patient can leave one final rating with optional private feedback under History after completion. Public ratings use stored aggregates only.

## Demonstrate records and prescriptions

Use synthetic data only. The isolated browser journey below exercises the workflow immediately. For manual use with the demo accounts above, book a published slot with your approved doctor and complete it from the doctor's schedule once the start time arrives.

1. Open [Consultations](http://127.0.0.1:3000/records) as the doctor. Choose **Document visit**. Enter a synthetic assessment and treatment instructions. Use **Add medicine** for each sample. Explicitly enter daily IST times separated by commas and a duration counting both dates.
2. Save, review the exact snapshot and approve. Issuing releases every field including notes. Without medicines, choose **Release notes** instead.
3. Sign in as the patient. Open [Prescriptions](http://127.0.0.1:3000/prescriptions) or [Medical history](http://127.0.0.1:3000/records). Open a record for print or protected PDF download. Select its QR image to open public verification on this computer. The [verification page](http://127.0.0.1:3000/verify) without a code shows an unknown result. Loopback QR links cannot reach this server from another device.
4. With a confirmed appointment for another approved doctor, open **Sharing**, choose a record and select that visit. Its doctor can check Shared history until the grant ends. Withdraw from the same record and repeat the check.
5. The issuing doctor can open the record, create a correction and approve again. Check the old code for supersession. Revoke the current version with a reason and confirm its status. Printed and downloaded copies are snapshots.

## Demonstrate assistance and adherence

Use the local synthetic accounts described above. The [assistant](http://127.0.0.1:3000/assistant) requires a patient login. Use the demo directory seed once if you need open listings. The sample prompts below work without a model.

- “Find a dermatologist in Pune under ₹800” checks actual open slots. Try “Find a cardiologist in Mumbai on a Monday evening” for day filtering. Review the profile and complete the normal booking confirmation yourself.
- “Explain my prescription schedule” reads the selected valid release. Follow up with “How long?” The doctor must have issued a version with medicines. Try “Should I double my dose?” to see the refusal path.
- “Show my dose checklist” checks active entries and settings. Open [Medications](http://127.0.0.1:3000/medications) to confirm changes. Conversation history is limited to ten exchanges in the current view. Clear it before switching demonstrations.

To see actual delivery, issue a synthetic prescription with an explicit IST time several minutes in the future. Enable reminders and confirm consent before that time. Log out if desired. The worker polls every 15 seconds. Sign back in, refresh and check Notifications. Mark read, then confirm a report separately under Today. For a faster controlled rehearsal, run the isolated browser suite below. It uses an isolated clock, real API calls, PostgreSQL and the same delivery operation.

Reminder consent applies to all valid prescriptions. Pause retains consent, withdrawal clears it, and cancelling one reminder leaves the prescription unchanged. These permissions are separate from historical sharing with a doctor. Never send real data. Delivery is in-app only. Use `docker compose ps -a reminders` to check the process. It stops after five consecutive failures. Once connectivity is restored, use `docker compose start reminders`. Jobs outside the 30-minute delivery window are suppressed.

### Model configuration

Leave LLM_ENDPOINT, LLM_MODEL and LLM_KEY blank for local deterministic operation. No inference service or payment is needed. To opt into model routing, set the following in the ignored root .env using an already-running chat-completions-compatible service supporting a single JSON intent response. Example for a local server accessible through Docker Desktop:

```dotenv
LLM_ENDPOINT=http://host.docker.internal:11434/v1/chat/completions
LLM_MODEL=replace-with-your-installed-model
LLM_KEY=
```

Provide LLM_KEY only if your endpoint requires it. Use a trusted HTTPS endpoint for remote access. Recreate with `docker compose up -d --force-recreate backend reminders`. Never print the resolved environment. Only predefined synthetic intent examples reach the provider. Raw prompts, profile data and records stay local. The model selects among allowed routes. Local code supplies all facts. Invalid outputs and outages use labeled deterministic fallback. No simulated streaming. Keep LangSmith tracing disabled. Use synthetic inputs only.

## Verify the build

For host development use Node 24.15+ within 24.x or Node 26.x with npm 11, Python 3.12 and uv. Run each block from the repository root. The frontend examples assume the Compose stack is running. Set `BASE_URL` if you changed the frontend port. For a different API origin in host development, use [the frontend example](frontend/.env.example) in `frontend/.env.local`.

```sh
cd frontend
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run capture
```

The browser and visual suites create persistent synthetic accounts. Run only against a local development stack. The browser suite uses Chrome on macOS. On other systems install the matching Chromium with `npx playwright install chromium`. Use `PLAYWRIGHT_CHANNEL=chromium` to select installed Playwright Chromium on macOS. Run `npm run test:visual` in the same browser and OS as the reviewed baselines. Inspect any differences before intentionally updating baselines. The capture script targets system status. Captures default to ignored `frontend/test-results/preview`. Run the capture command last because Playwright clears its output directory before a test run.

For the isolated three-role journey, run `sh scripts/verify-portals.sh` from frontend after building Next.js and installing backend dependencies. It uses the local Python environment and Docker with free loopback ports 55438, 8107 and 3107. A disposable PostgreSQL container receives temporary accounts. The isolated test advances the encounter and dose clocks for timed decisions. The script compares Chrome screenshots against the reviewed macOS baselines and stops its temporary processes.

The concurrency test needs a disposable database name ending in `_test` and permission to create and drop its own temporary database. For the backend, the following uses a new disposable database on loopback port 55437, separate from the development volume. It stops only the temporary container it created. Use a free port and never point `TEST_DATABASE_URL` at a non-test database. Without this variable, PostgreSQL integration tests skip. See [backend configuration](backend/.env.example) for a host API.

```sh
(
  set -eu
  cd backend
  uv sync --frozen
  uv run --frozen ruff check .
  uv run --frozen ruff format --check .
  test_password=$(openssl rand -hex 24)
  test_db=$(docker run --rm -d --tmpfs /var/lib/postgresql/data:rw \
    -p 127.0.0.1:55437:5432 -e POSTGRES_USER=cn004 \
    -e POSTGRES_PASSWORD="$test_password" -e POSTGRES_DB=cn004_test postgres:17-bookworm)
  trap 'docker stop "$test_db" >/dev/null' EXIT
  for attempt in $(seq 1 30); do
    if docker exec "$test_db" pg_isready -q -h 127.0.0.1 -U cn004 -d cn004_test; then break; fi
    sleep 1
  done
  export TEST_DATABASE_URL="postgresql+psycopg://cn004:$test_password@127.0.0.1:55437/cn004_test"
  export DATABASE_URL="$TEST_DATABASE_URL"
  uv run --frozen pytest -q
  uv run --frozen alembic upgrade head
  uv run --frozen alembic current --check-heads
)
```

## Where to start

| If you want to… | Read |
| --- | --- |
| Work on this repository | [Instructions for contributors and agents](AGENTS.md) |
| Understand the patient journey and four interfaces | [Product vision](docs/product/PRODUCT_VISION.md) |
| Check a behavior or its acceptance criteria | [Product requirements](docs/product/PRD.md) |
| Review the proposed competition release | [MVP scope](docs/product/MVP_SCOPE.md) |
| Design a screen or review its states | [Design system](docs/design/DESIGN_SYSTEM.md) |
| Locate a responsibility or review a trade-off | [System architecture](docs/architecture/SYSTEM_ARCHITECTURE.md) and [decision record](docs/architecture/ARCHITECTURE_DECISIONS.md) |
| Check access, consent, safety or privacy controls | [Security requirements](docs/security/SECURITY_REQUIREMENTS.md) |
| Choose the next increment | [Development roadmap](docs/DEVELOPMENT_ROADMAP.md) |
| Review what actually happened | [Evidence guide](codex-evidence/README.md), [model usage](codex-evidence/MODEL_USAGE_LOG.md), [understanding](codex-evidence/lifecycle/01-understand.md) and [plan](codex-evidence/lifecycle/02-plan.md) |

## How to read these documents

| Label | Meaning |
| --- | --- |
| **Approved** | Required by the project brief or a recorded owner decision. This says nothing about implementation status. |
| **Proposed** | A recommendation awaiting review. |
| **Open** | A question that still needs a decision. |
| **Future** | Explicitly deferred work outside the current increment. |

The approved design is a modular monolith with a Next.js web client, a FastAPI backend and PostgreSQL for durable data and jobs. Three constrained agents can assist people. Booking, authorization, doctor approval and prescription issuance must work with the model unavailable.

**Submission status** — [CN-012 repository review](codex-evidence/lifecycle/CN-012-repository.md) packages the locally verified synthetic demonstration. GitHub publication and public deployment remain pending.
