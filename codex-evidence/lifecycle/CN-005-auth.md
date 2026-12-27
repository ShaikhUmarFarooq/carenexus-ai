# CN-005 · Backend authentication · 2026-12-27

The owner requested the backend portion of P01 and Q01 on top of uncommitted CN-004 and partial CN-005 work on main. The [routes](../../backend/app/api/auth.py), [operator command](../../backend/app/create_admin.py) and [migration](../../backend/migrations/versions/0002_auth.py) implement ADR-004 for identity only. No new dependencies. Existing clinical model drafts remain unmigrated.

## Observed locally

- Docker access required permission outside the sandbox. Docker 29.10.2 and PostgreSQL 17 were available. The initial test collection caught a malformed password field after editing. Corrected it and reran.
- The [README](../../README.md) disposable database procedure passed 13 tests initially. Review found that reactivation could restore old sessions. Added database revocation, a login state recheck and coverage for reactivation and refusal to downgrade populated tables. Final frozen Pytest run passed 14 tests with no skips. Empty schema upgrade and downgrade passed, followed by a separate upgrade to head. Ruff lint and formatting passed.
- Rebuilt only the Compose backend. Alembic reported 0002_auth at head. PostgreSQL listed users and sessions in carenexus. Live HTTP returned 200 for readiness and CSRF, 401 for anonymous identity, 403 for missing login CSRF and 401 for invalid credentials with CSRF.
- Positive registration, login, logout, role checks and operator provisioning ran against disposable PostgreSQL with TestClient and simulated terminal input. No persistent administrator was created. Restricted test routes exist only in the test app.

No frontend tests, hosted CI, deployment, doctor verification or consent workflow in this increment. Review [remaining security work](../../docs/security/SECURITY_REQUIREMENTS.md) before public use.
