# Compliance

<!-- Newest review first. Keep earlier reviews below as history. -->

## Review — 2026-12-29

**What was reviewed:** levvai-website, branch `clt-tenant` (commits c95c322 and de3cc92: tenant skins, Scheduling, agency and worker portals, SOW create changes), before deploying to Cloud Run `levvai-website` (project levvai, us-east1).
**Verdict:** Ready to publish (no blockers from this branch).
**Not legal advice:** this review lowers risk but can't rule out claims. Items marked *Lawyer* need a professional opinion.

### Blockers
None from this branch.

### Fix soon
| # | Area | Finding | Where | Fix | Status |
|---|---|---|---|---|---|
| F1 | Dependencies | `npm audit --omit=dev`: 8 known vulnerabilities, 1 critical. Next.js 13.5 (SSRF in Server Actions, cache poisoning), plus postcss, xlsx, zod, nanoid, picomatch, source-map-js. All pre-existing; this branch changes no dependencies. | `package.json` | Upgrade Next.js to a patched release and replace `xlsx` (no fixed version on npm). Test the app after, since these are major upgrades. | Open |
| F2 | Third-party content | 12 logo, integration and media files have no licence record. Pre-existing. | `public/logos/`, `public/integrations/`, `public/media/` | Add a CREDITS file saying where each came from and on what terms; use third-party logos only to refer to the integration. | Open |

### Notes
- The worker join page (`/worker/join/…`) is the only new public page; everything else under `/shifts`, `/supplier`, `/supplier-records` and `/worker` requires sign-in (`middleware.ts`), and the server decides what each person sees.
- Dependency licences: 31 packages with no licence field and axe-core (MPL-2.0, dev only), pre-existing; no copyleft in what is served.
- The scanner's "assigned secret" hits are test fixtures.

### Checked
- Scanner run: 4 test-fixture hits; no secret-bearing files; no secrets in history; 12 media files without records (pre-existing).
- Vulnerability audit: `npm audit --omit=dev`, 8 (1 critical, 6 high, 1 moderate), all pre-existing.
- Checklist sections reviewed: A, B, C, I. Skipped as not applicable: D–H, J, K (covered in the backend review or unchanged by this branch).

### Skipped by the user
- None.
