# CareNexus AI · Judge walkthrough

Allow about two minutes after setup. Use a trusted local machine with Docker, OpenSSL, Python 3.12, uv, Node 24.15+ (24.x) or 26.x, npm 11 and a graphical session. Use Chrome on macOS. On Linux run `npx playwright install chromium` from frontend after installing packages.

From the repository root, prepare once.

```sh
cd backend
uv sync --frozen
cd ../frontend
npm ci
npm run build
```

From frontend, run once per audience.

```sh
sh scripts/verify-portals.sh --demo
```

Leave loopback ports 3107, 8107 and 55438 free. Let Playwright switch between windows. The terminal names each scene. The runner creates fresh synthetic accounts, a separate random administrator password and a temporary PostgreSQL database in memory. Normal exit stops the local servers and removes that database. Repeat the command for a fresh start. Never publish this harness. The [manual preview](../README.md#local-portal-demo) uses separate, persistent accounts and real time.

## Short narration

1. **Review.** “River edits a patient profile. Sage submits a practice. An administrator records a rejection, then approves a resubmission. This is internal demo review only. Sage signs in again to publish a slot.”
2. **Book.** “The assistant is running locally without a language model. It reads available practices. River checks the fee, selects a time and confirms the appointment. Both schedules now reflect the same booking.”
3. **Consult.** “The demo advances the visit clock. Sage completes the visit. River can now review it. Sage saves a synthetic record and approves the precise prescription before release.”
4. **Verify.** “River sees the release in medical history. The QR opens a public status check. Reading the document itself requires permission.”
5. **Follow up.** “The assistant reads the issued schedule. River controls reminders. The demo advances the dose clock and calls the worker operation. Check the inbox and sharing controls. Revocation changes what the same public code reports.”

For a silent run without a display use `JUDGE_DEMO=1 sh scripts/verify-portals.sh`. For screenshot comparison and accessibility checks on the baseline machine omit both options. The paced presentation skips visual assertions.
