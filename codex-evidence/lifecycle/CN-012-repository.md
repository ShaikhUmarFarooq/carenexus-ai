# CN-012 · Competition repository review · 2026-12-27

The owner authorized a local submission commit. The repository started on main with one foundation commit, 504dc2e, and no configured remotes. The completed application and milestone records were in the working tree. Preserve their chronology in the evidence pack and keep the original Git history.

## Local checks

- Reviewed tracked and untracked candidates, ignore rules, Git history and the staged paths. The protected Git index initially denied the write. Retried with scoped permission. No local environment file, database export, cache, browser trace or dependency installation was selected. Three sanitized environment examples are included.
- Checked text patterns for provider tokens, private keys, embedded credentials, private paths and email addresses. Compared local secret values in memory without printing them. Reviewed matches were test fixtures, placeholders, generated variable references and disposable CI database settings. This targeted review cannot guarantee absence of secrets.
- Decoded 160 indexed PNGs with Sharp and inspected a contact sheet. No EXIF, XMP or IPTC metadata was detected. The set includes 56 evidence captures, 102 browser baselines and two product graphics.
- Exported the Git index into an empty temporary directory. Generated fresh local settings following the [README](../../README.md#start-locally) and validated Compose. The [isolated release rehearsal](../../scripts/check_release.py) built from the export and passed TLS, secure cookie, origin, authorization, worker and migration checks. Its temporary resources were removed. Subsequent edits were documentation only.
- Reviewed the [architecture](../../docs/architecture/SYSTEM_ARCHITECTURE.md), [judge walkthrough](../../docs/JUDGE_WALKTHROUGH.md) and [deployment limits](../../docs/RELEASE.md). The application defaults to deterministic routing. Use synthetic records only. The paced browser journey and full application test counts remain [CN-011 results](CN-011-release.md).

## Publication boundary

No remote was added. No GitHub submission, hosted CI run, deployment, paid service or live inference was attempted. Git had no explicit author settings. The local release uses a project label and reserved invalid email to avoid adding machine-derived contact information. Existing commit metadata remains intact and should be reviewed before public sharing.
