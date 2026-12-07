# Security

Never publish SMTP authorization codes, passwords, `.env`, database dumps or private comments in Issues or pull requests. Use GitHub private vulnerability reporting when enabled, or contact the owner through the profile first without including sensitive details.

## Waline advisory

As of 2026-12-07, `@waline/client@3.16.3` is covered by [GHSA-7w94-hxwm-gg99](https://github.com/advisories/GHSA-7w94-hxwm-gg99). It affects unsafe interpolation in the optional `UserList` widget; the advisory explicitly says the standard Vue comment component is unaffected. No fixed npm release is available.

Only the official `init` entry is bundled. esbuild removes optional widgets; the distributed bundle exports only `init`. Asset generation and regression tests reject `wl-user-list` / `wl-recent-list`. Do not add these widgets without reviewing the advisory again.

`audit-ci.json` allows only this advisory for the documented mitigation. Other high/critical advisories fail CI. Raw `npm audit` still reports it against the installed development package; upstream is not claimed fixed. Remove the exception after an upstream fixed release and rerun tests. Dependabot tracks updates.

The official client also embeds a public Giphy demo API key. GIF search is disabled on this site. `.gitleaksignore` records only that reviewed bundle finding, not a file-wide exception; re-review the fingerprint when regenerating the client. No site SMTP or database credentials belong in the bundle.

## Operations

- Local preview binds to loopback. PostgreSQL has no host port.
- Production requires HTTPS URLs and does not reuse the local comment URL.
- Database and SMTP credentials remain in `.env` / backend secret storage, never static artifacts.
- Restore backups into a new database and verify before switching.
- Real administrator onboarding and QQ delivery are owner-managed. Synthetic accounts only exist in disposable test containers.
