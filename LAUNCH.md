# Launch kit — RepoTruth

Everything ready to post. Links: site https://project1-seven-blush.vercel.app ·
repo https://github.com/ishaanluthra/repotruth · preview `assets/preview.png`.

## Show HN

**Title:** Show HN: RepoTruth – paste a repo URL, find where its docs lie to AI agents

**Body:**

> AI agents treat AGENTS.md / CLAUDE.md / README as ground truth. When a script is
> renamed, a path moves, or .env.example drifts from the code, the agent confidently
> follows instructions that no longer exist — and burns tokens discovering it.
>
> RepoTruth checks every verifiable claim in those files against the repo itself:
> paths (with did-you-mean renames), npm scripts, env vars the code actually reads
> vs .env.example, and version claims vs package.json. Paste a public GitHub URL
> and get a 0–100 score, a copy-paste fix patch, and a prompt you can hand to your
> coding agent. Deterministic static analysis — no LLM, no API key, nothing stored.
>
> There are good CLI linters in this space (agents-lint et al.); the differences
> here are the zero-install web check, env drift in the same report, and a live
> badge + PR-comment GitHub Action. It dogfoods itself (100/A on this repo) via
> the bundled Action.
>
> Try the one-click broken demo, or paste your own repo. Feedback especially
> welcome on false positives — precision is the whole product; add
> `<!-- repotruth:ignore -->` to suppress intentional examples.

## X / Twitter thread

1. Your AGENTS.md is lying to your AI agent. 🧵
   It references `src/old-path.ts` (renamed in March), tells Claude to run `npm run devv` (doesn't exist), and your `.env.example` is missing 4 vars the code reads.
   Every session starts confused. I built RepoTruth to catch this:
   [site link] [screenshot]
2. Paste any public GitHub repo URL → 0–100 truth score in seconds. No signup, no install, no API key. Deterministic checks only — dead paths, dead scripts, env drift, version drift.
3. Every finding ships with the fix: did-you-mean renames, a copy-paste patch, and a prompt you can paste straight into Claude/Codex: "fix these stale claims".
4. It also lives where devs work: `npx repotruth` locally, a GitHub Action that comments the score on your PRs, and a live badge for your README.
5. RepoTruth checks itself via its own Action: 100/A. Try the broken demo (intentionally stale repo) or throw your own repo at it. GitHub link + feedback welcome 👇

## Reddit

- r/programming / r/coding: "I built a tool that checks whether your AGENTS.md/CLAUDE.md still tells the truth" — lead with the demo + a real report screenshot, disclose it's your project.
- r/ClaudeAI, r/cursor: angle = token waste from stale context — lead with the stale-token estimate + fix-prompt workflow.

## Product Hunt (later, after HN feedback round)

- Tagline: "Paste a repo URL. Find where its docs lie to your AI agent."
- First comment: maker story (the renamed-file incident), demo link, ask for repos to dogfood.

## Awesome-list PRs (submit one at a time, follow each list's format)

Targets to verify + PR (alphabetical insert, one link, no marketing copy):
`awesome-claude-code`, `awesome-ai-agents`, `awesome-developer-tools` /
`awesome-opensource` equivalents. Suggested entry:

```markdown
- [RepoTruth](https://github.com/ishaanluthra/repotruth) — Web-first checker that verifies paths, scripts, env vars and versions claimed in AGENTS.md/CLAUDE.md/README/docs against the code; live score badge + GitHub Action.
```

Check each repo's CONTRIBUTING for category/format before opening the PR.
Don't batch-submit the same PR to many lists on the same day.

## Accounts still needed from maintainer

- npm publish (`npm whoami` → not logged in): enables `npx repotruth` without GitHub. Until then: `npx -y github:ishaanluthra/repotruth` works via the bundled `dist/cli.mjs` + `prepare` build.
- Vercel Git connection (dashboard → Settings → Git) for auto-deploy on push; CLI deploy works today (`npx vercel deploy --prod`).
- HN / X / Product Hunt posting accounts.
