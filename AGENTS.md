# Repository delivery and merge policy

This repository belongs to `Ming-1984`. Public visibility permits reading,
forking and proposing pull requests; it does not authorize merging or publishing.

- Work on a `codex/` topic branch and open a draft pull request. Do not push
  directly to `main`, force-push it, delete it, or bypass its active rulesets.
- Do not merge any pull request, including Dependabot updates, unless the owner
  explicitly approves that specific pull request in the current chat or performs
  the merge on GitHub. Access to the owner's credentials is not merge approval.
- Passing CI is required but does not authorize a merge. Review the actual diff,
  dependency provenance, migrations and relevant test results before presenting it.
- Do not enable automatic merging, give another account write/admin access, add
  a ruleset bypass actor, or weaken workflow permissions without owner approval.
- Changes to rulesets or access controls must be requested by the owner, scoped
  to this repository, and verified through the effective GitHub settings.
- Keep `.env`, database contents, backups and private local archives out of Git.
  Report secret status only; never include credential values in output or PRs.
- Keep PaperMod unmodified. Prefer upstream facilities and narrow project
  overrides. Preserve published article URLs and curated content metadata.

Use `npm run check` for functional changes and `npm run comments:check` for
comment/backend changes. Documentation-only changes do not need repeated local
functional tests; required GitHub checks still apply.
