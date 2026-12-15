# RepoTruth

**Your repo docs are lying to your AI agent. RepoTruth catches every verifiable lie.**

AI agents trust `AGENTS.md`, `CLAUDE.md`, your README and docs as ground truth — then
confidently run deleted scripts, edit renamed files, and burn tokens re-discovering
that the map doesn't match the territory. RepoTruth verifies every claim that can be
verified:

- 📁 **Dead paths** — files/dirs referenced in agent files & docs that no longer exist (with did-you-mean fixes)
- 🛠️ **Dead scripts** — `npm run buidl` when the script is `build` <!-- repotruth:ignore -->
- 🔑 **Env drift** — vars the code reads (`process.env.X`) vs `.env.example` vs docs — the check other linters skip
- 📌 **Version drift** — "Node 16" / "React 17" claims vs `package.json` <!-- repotruth:ignore -->
- 🧭 **Missing agent map** — repos with no `AGENTS.md`/`CLAUDE.md` at all

Output: a **0–100 truth score**, every finding with file:line, a copy-paste fix patch,
a ready-to-paste prompt for your AI agent, and a live README badge. Deterministic
static analysis — no LLM, no API key, nothing stored.

![RepoTruth — paste a repo URL, get a truth score](assets/preview.png)

**Live demo:** https://project1-seven-blush.vercel.app

## Try it

**Web (no install):** paste any public GitHub repo URL on the RepoTruth home page —
or hit *"Try the broken demo repo"* to see a report instantly.

**CLI (local folder):**

```bash
npx -y github:ishaanluthra/repotruth /path/to/repo   # no install (npm publish coming)
repotruth . --json                                    # after `npm i -g repotruth`
repotruth . --max-warnings 0                          # CI-strict
# from a clone, without building:
npx tsx cli/index.ts /path/to/repo
```

**GitHub Action** — comment the score on every PR (copy [`.github/workflows/repotruth.yml`](.github/workflows/repotruth.yml) into your repo):

```yaml
- uses: ishaanluthra/repotruth/.github/actions/repotruth@main
```

**Badge for your README:** after checking a repo, copy the badge snippet, or use
`![repotruth](https://YOUR-DEPLOYMENT/badge/owner/repo)` directly — it renders your
live score and updates as the repo changes.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # core checker tests
npm run build      # production build
```

Optional: set `GITHUB_TOKEN` (see `.env.example`) to raise GitHub API limits from
60 to 5,000 requests/hour for web checks.

## How is this different from agents-lint / ctxtruth / context-drift?

Those are good CLI linters for agent files, and they own symbol/snippet-level checks.
RepoTruth is **web-first** (paste a URL, no clone), adds **env drift** and version
drift to the same report, and ships **fixes + a shareable live badge** instead of
only terminal output. The CLI here is a thin wrapper over the same core for CI.

## How it works

`src/lib/checker.ts` is a pure function over a snapshot of repo files: extract
backtick path claims and `npm run` commands from claim files (`AGENTS.md`,
`CLAUDE.md`, root README, `docs/**`, `.github/**`), cross-check them against the
repo tree, `package.json`, and env usage in code. Only claim files are scanned —
quoting other projects in research notes won't false-positive, and gitignored
paths (`node_modules/`, `.env`) are never flagged.

## License

MIT — see [LICENSE](LICENSE). Research behind the project: [reports/Developer tool gaps 2026.md](reports/Developer%20tool%20gaps%202026.md).
