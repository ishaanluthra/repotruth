# RepoTruth — progress & roadmap

## Status: weekend MVP built ✅ + deployed ✅ (2026-12-15)

- GitHub: https://github.com/ishaanluthra/repotruth (public, CI green)
- Live site: https://project1-seven-blush.vercel.app (Vercel project `repotruth`, deployment protection DISABLED for public access; verified home/demo/badge unauthenticated)
- Note: `repotruth.vercel.app` is taken by an unrelated project; Vercel Git auto-deploy is not linked yet (needs GitHub login connection in Vercel dashboard) — redeploy with `npx vercel deploy --prod` or connect the repo there.

| Piece | State |
|---|---|
| Pure checker core (`src/lib/checker.ts`) | ✅ dead paths (+did-you-mean), dead scripts, env drift, version drift, missing agent map; 0–100 score; stale-token estimate; suggested patch |
| Tests (`tests/checker.test.ts`) | ✅ 4/4 passing (broken demo, clean repo = 100, claim-file scoping, missing `.env.example`) |
| Web app (Next 16 + shadcn) | ✅ URL input, instant broken-demo, report card, copy-fix-prompt / copy-patch / copy-badge, error + loading states |
| GitHub fetching (`src/lib/github.ts`) | ✅ public repos via API + raw; optional `GITHUB_TOKEN`; clear rate-limit errors |
| Live badge (`/badge/:owner/:repo`) | ✅ SVG, 1h cache, `unknown`/`rate limited` fallbacks |
| CLI (`cli/index.ts`) | ✅ local folder scan, `--json`, `--max-warnings`, exit codes (run from a clone via `npx tsx`) |
| Dogfood | ✅ `npx tsx cli/index.ts .` → 97/A on this repo |
| Build | ✅ `npm run build` passes; runtime smoke-tested (demo + real repo + badge) |

## Why this angle (competitive landscape, verified 2026-12-15)

The plain "AGENTS.md linter CLI" lane is already crowded — `ctxtruth` (paths/scripts/
commands/symbols/snippets/versions), `context-drift` (drift score + Action),
`agents-lint`/`agnix`, `driftlint`, `baton`/`stalebrain` (git-history drift).
RepoTruth deliberately changes the wedge instead of out-linting them:

1. **Web-first, URL-instant** — paste a repo URL, get a report card. No install/clone
   (the gitingest 16k★ / gitdiagram 20k★ pattern).
2. **Env drift included** — vars the code reads vs `.env.example` vs docs; missing
   from competitors' check lists.
3. **Shareable badge** — live SVG badge for READMEs = free distribution loop.
4. **Fixes, not just findings** — copy-paste patch + a ready prompt for your AI agent.
5. CLI second (thin wrapper over the same core) for CI/pre-commit.

Research base: `research_notes/Developer tool gaps 2026/` (4 tracks),
synthesis in `reports/Developer tool gaps 2026.md`.

## Next steps (in order)

- [ ] Push to GitHub (public, MIT) + deploy web app to Vercel; point badge snippet at the real domain
- [ ] `GITHUB_TOKEN` in Vercel env (5,000 req/hr) — current unauth limit is 60/hr/IP
- [ ] Launch: Show HN + r/programming + X thread with a before/after report card; Product Hunt later
- [x] GitHub Action (`.github/actions/repotruth`) posting/updating the score as a PR comment; self-dogfood workflow in `.github/workflows/repotruth.yml`
- [x] Compile CLI to plain JS (`dist/cli.mjs` via esbuild, `prepare` builds on git-install) — `npx -y github:ishaanluthra/repotruth` works today; npmjs publish pending maintainer login
- [x] OG/social card (`app/opengraph-image.tsx`) + launch kit (`LAUNCH.md`)
- [ ] v2 checks: cross-file conflicts (AGENTS says yarn, README says npm), stale-by-git-history age per claim, Makefile/justfile targets, monorepo/pnpm-workspace `package.json`s
- [ ] v2 growth: hosted history per repo (score-over-time graph), weekly drift digest Action, team dashboard — the hosted-state moat

## Known limitations (honest)

- Unauthenticated GitHub API: 60 req/hr per IP; large repos cap fetched content at 160 files / 64 KB each.
- Env scan covers JS/TS `process.env` and Python `os.environ`/`getenv` only.
- "Documented but unused" env vars can be legitimately consumed by external tools — warning, not error.
- Static path extraction uses backtick spans in claim files; prose claims ("auth lives in the BFF") need an LLM check — deliberately out of scope for the deterministic MVP.
