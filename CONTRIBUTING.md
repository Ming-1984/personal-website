# Contributing

Clone with `--recurse-submodules`, install the pinned Hugo and Node.js 24, then run:

```sh
npm ci
npm run assets
npm run audit
npm run check
```

For comment changes, run `npm run comments:check` with Docker. Tests use synthetic addresses and isolated containers; never production SMTP or data.

Keep PaperMod unmodified. Prefer native Hugo / theme behavior and narrow template overrides. Update the submodule deliberately and rerun checks. Preserve published article URLs and curated metadata. New writing uses Hugo archetypes, not content-overwriting importers.

Do not commit `.env`, private drafts, personal-data logs or database dumps. Article and identity licensing is separate from code; see CONTENT_LICENSE.md.
