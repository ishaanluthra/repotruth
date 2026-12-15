// Server-side GitHub fetching: turn a public repo URL into a RepoSnapshot.
// Unauthenticated (60 req/hr per IP) — sufficient for the MVP demo.

import type { RepoSnapshot } from "./checker";

export function parseRepoInput(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim();
  const gh = trimmed.match(/github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/.*)?$/);
  if (gh) return { owner: gh[1], repo: gh[2] };
  const shorthand = trimmed.match(/^([\w.-]+)\/([\w.-]+)$/);
  if (shorthand) return { owner: shorthand[1], repo: shorthand[2] };
  return null;
}

const MAX_CONTENT_FILES = 160;
const MAX_BYTES = 64_000; // skip huge generated files

function shouldFetch(path: string): boolean {
  const base = path.split("/").pop() ?? path;
  if (/^(AGENTS|CLAUDE|GEMINI|COPILOT|README)(\..*)?$/i.test(base)) return true;
  if (/\.(md|mdx)$/i.test(path) && (path.startsWith("docs/") || path.startsWith(".github/"))) return true;
  if (path === "package.json" || path.endsWith("/package.json")) return true;
  if (/(^|\/)\.env\.(example|sample|template)$/.test(path)) return true; // never fetch a real .env
  if (/\.(ts|tsx|js|jsx|mjs|cjs|py)$/i.test(path)) return true;
  if (path === ".cursorrules") return true;
  return false;
}

async function ghFetch(url: string, accept: string): Promise<Response> {
  const token = process.env.GITHUB_TOKEN;
  return fetch(url, {
    headers: {
      Accept: accept,
      "User-Agent": "RepoTruth/0.1",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(20_000),
  });
}

export async function fetchRepoSnapshot(ownerRepo: string): Promise<RepoSnapshot> {
  const parsed = parseRepoInput(ownerRepo);
  if (!parsed) throw new Error("Enter a GitHub repo URL like https://github.com/owner/repo (or owner/repo).");
  const { owner, repo } = parsed;

  const metaRes = await ghFetch(`https://api.github.com/repos/${owner}/${repo}`, "application/vnd.github+json");
  if (metaRes.status === 404) throw new Error(`Repo ${owner}/${repo} not found — it may be private or misspelled. RepoTruth only reads public repos.`);
  if (metaRes.status === 403) throw new Error("GitHub rate limit hit (unauthenticated). Try again in a few minutes.");
  if (!metaRes.ok) throw new Error(`GitHub returned ${metaRes.status} for ${owner}/${repo}.`);
  const meta = (await metaRes.json()) as { default_branch?: string; size?: number };
  const branch = meta.default_branch ?? "main";

  const treeRes = await ghFetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    "application/vnd.github+json"
  );
  if (!treeRes.ok) throw new Error(`Could not list files for ${owner}/${repo} (GitHub ${treeRes.status}).`);
  const tree = (await treeRes.json()) as { tree?: { path: string; type: string; size?: number }[] };
  const entries = (tree.tree ?? []).filter((e) => e.type === "blob");
  const fileList = entries.map((e) => e.path);

  const wanted = entries
    .filter((e) => shouldFetch(e.path) && (e.size ?? 0) <= MAX_BYTES)
    .slice(0, MAX_CONTENT_FILES);

  const files: Record<string, string> = {};
  await Promise.all(
    wanted.map(async (e) => {
      try {
        const res = await ghFetch(
          `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${e.path}`,
          "text/plain"
        );
        if (res.ok) files[e.path] = await res.text();
      } catch {
        // skip individual failed files; existence checks still use fileList
      }
    })
  );

  const candidates = entries.filter((e) => shouldFetch(e.path) && (e.size ?? 0) <= MAX_BYTES).length;
  return { files, fileList, label: `${owner}/${repo}`, sampled: candidates > MAX_CONTENT_FILES };
}
