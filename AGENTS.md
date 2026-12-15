# RepoTruth — instructions for AI agents & contributors

RepoTruth is a web-first repo truth checker: paste a public GitHub repo URL and it
verifies every path, script, env var and version claimed in `AGENTS.md`, `CLAUDE.md`,
the README and `docs/**` against the code itself. Deterministic static analysis —
no LLM calls, no API keys required from users.

## Stack & layout

- Next.js 16 (App Router, Turbopack) + React 19 + TypeScript + Tailwind v4 + shadcn/ui (base-nova, lucide icons)
- `src/lib/checker.ts` — **pure core** (no Next/Node APIs). Web and CLI both import it. Keep it that way.
- `src/lib/github.ts` — server-only: turns a repo URL into a `RepoSnapshot` via the GitHub API (optional `GITHUB_TOKEN` env raises rate limits)
- `src/lib/demo.ts` — built-in intentionally-broken sample repo for the instant demo
- `src/app/api/check/route.ts` — `POST {url}` or `{demo:true}` → `{report}`
- `src/app/badge/[owner]/[repo]/route.ts` — live SVG score badge
- `src/components/checker-client.tsx`, `report-view.tsx` — client UI (shadcn `Field`/`Input`/`Button`/`Card`/`Badge`/`Alert`)
- `cli/index.ts` — thin local CLI over the same core (`npx tsx cli/index.ts [path] [--json]`)
- `tests/checker.test.ts` — `node:test` suite for the core (run: `npm test`)

## Commands

```bash
npm run dev      # local dev server
npm test         # core checker tests (node --test)
npm run build    # production build — must pass before committing
npm run lint     # eslint
npx tsx cli/index.ts .        # dogfood: check this repo itself
```

## Rules

1. **Check Context7 before writing library code.** This project uses Next.js 16,
   whose APIs differ from older versions — read `node_modules/next/dist/docs/`
   (or Context7 `/vercel/next.js`) before using App Router APIs. Same for any
   shadcn component: `npx shadcn@latest docs <component>` first.
2. **The core stays pure & deterministic.** No network, no FS, no LLM in
   `checker.ts`. New checks = new `Finding.check` kind + a test in
   `tests/checker.test.ts` (demo broken repo + clean repo both covered).
3. **Precision over recall.** False positives kill trust in a truth checker.
   Only scan *claim files* (`AGENTS.md`/`CLAUDE.md`/`GEMINI.md`/`COPILOT.md`,
   root README, `docs/**`, `.github/**`, `.cursorrules`). Never flag paths
   under `node_modules/`, the literal `.env` (gitignored by design), or
   `process.env.*` code references as paths.
4. **Env drift is our wedge** (see `PROGRESS.md` → Competitive landscape).
   Keep `process.env.X` / `process.env["X"]` / Python `os.environ` extraction
   and the "documented but unused" warning honest about external tools.
5. **Never store user repo data.** Web checks fetch public files in-memory
   and discard them. No DB, no analytics on repo contents.
6. Commit only when `npm test` and `npm run build` pass. Dogfood before
   releasing: `npx tsx cli/index.ts .` should stay at grade A.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
