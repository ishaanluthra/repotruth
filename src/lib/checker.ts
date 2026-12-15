// RepoTruth core checker — pure functions over a snapshot of repo files.
// No Next.js / Node APIs here, so the web app and the CLI share this code.

export interface RepoSnapshot {
  /** path -> text content, for files we fetched/read */
  files: Record<string, string>;
  /** every path in the repo (for existence checks), even if content wasn't fetched */
  fileList: string[];
  label?: string;
  /** true when content fetching was capped (large repo) — disclosed in the report */
  sampled?: boolean;
}

export type Severity = "error" | "warning" | "info";

export interface Finding {
  id: string;
  check: "paths" | "scripts" | "env" | "versions" | "hygiene";
  severity: Severity;
  file: string;
  line?: number;
  message: string;
  suggestion?: string;
  /** copy-pasteable fix text */
  fix?: string;
}

export interface Report {
  label: string;
  score: number;
  grade: string;
  findings: Finding[];
  summary: { errors: number; warnings: number; infos: number; filesChecked: number };
  /** rough heuristic: chars on stale lines / 4 ≈ tokens an agent re-reads every session */
  staleTokensEstimate: number;
  patch: string;
}

// "Claim files": the repo's own instructions/docs — not arbitrary markdown
// (research notes quoting other projects would be false-positive city).
const DOC_FILE = (p: string) => {
  const base = p.split("/").pop() ?? p;
  if (/^(AGENTS|CLAUDE|GEMINI|COPILOT|README)(\..*)?$/i.test(base) && !p.includes("/")) return true;
  if (/^(AGENTS|CLAUDE|GEMINI|COPILOT)\.md$/i.test(base)) return true; // nested agent files
  if (p.startsWith("docs/") && /\.(md|mdx)$/i.test(p)) return true;
  if (p === ".cursorrules" || p.startsWith(".github/") && /\.(md|mdx)$/i.test(p)) return true;
  return false;
};

const CODE_FILE = (p: string) => /\.(ts|tsx|js|jsx|mjs|cjs|py)$/i.test(p);

function lineOf(content: string, index: number): number {
  return content.slice(0, index).split("\n").length;
}

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[m][n];
}

function closest(word: string, candidates: string[]): string | undefined {
  let best: string | undefined, bestDist = Infinity;
  for (const c of candidates) {
    const d = levenshtein(word.toLowerCase(), c.toLowerCase());
    if (d < bestDist) { bestDist = d; best = c; }
  }
  return bestDist <= 3 ? best : undefined;
}

function pathExists(token: string, fileList: string[]): boolean {
  const t = token.replace(/^\.\//, "").replace(/\/$/, "");
  if (fileList.includes(t)) return true;
  if (fileList.some((f) => f.startsWith(t + "/"))) return true; // directory
  // bare filename may live in a subdir
  if (!t.includes("/") && fileList.some((f) => f.endsWith("/" + t))) return true;
  return false;
}

function didYouMean(token: string, fileList: string[]): string | undefined {
  const base = token.split("/").pop() ?? token;
  const sameBase = fileList.find((f) => (f.split("/").pop() ?? f) === base);
  if (sameBase) return sameBase;
  // renamed-file case: format.ts -> formatting.ts (stem prefix, same extension)
  const stem = base.replace(/\.[^.]+$/, "");
  const ext = base.slice(stem.length);
  const stemMatch = fileList.find((f) => {
    const b = f.split("/").pop() ?? f;
    const s = b.replace(/\.[^.]+$/, "");
    return b.endsWith(ext) && (s.startsWith(stem) || stem.startsWith(s));
  });
  if (stemMatch) return stemMatch;
  const near = closest(base, fileList.map((f) => f.split("/").pop() ?? f));
  return near ? fileList.find((f) => (f.split("/").pop() ?? f) === near) : undefined;
}

const KNOWN_FILE_EXT = /\.(md|mdx|json|ts|tsx|js|jsx|mjs|cjs|py|ya?ml|toml|txt|html?|css|sh|lock|mod)$/i;
// Generic filenames mentioned as a *category* ("AGENTS.md, CLAUDE.md, …") are not
// claims that this specific repo has them — only directory-qualified paths are.
const GENERIC_BARE_NAMES = new Set(["AGENTS.md", "CLAUDE.md", "GEMINI.md", "COPILOT.md", "README.md", "package.json", "LICENSE"]);

function isPathLike(token: string): boolean {
  const t = token.trim();
  if (!t || /\s/.test(t)) return false;
  if (/^(https?:|mailto:|#|\/)/.test(t)) return false;
  if (/[*?[\]{}<>]/.test(t)) return false; // globs / templates / placeholders
  if (/^(npm|pnpm|yarn|bun|node|git|cd|&&|\||sudo|npx)\b/.test(t)) return false;
  if (t === ".env" || t.startsWith("node_modules/") || t.startsWith("process.")) return false; // gitignored / generated / code refs are not repo paths
  if (/^[A-Z_][A-Z0-9_]*$/.test(t)) return false; // env var names
  if (t.includes("/")) return /^[a-zA-Z0-9_.\-/]+$/.test(t);
  if (GENERIC_BARE_NAMES.has(t)) return false;
  // bare filename: known file extension only (rejects Finding.check-style member refs)
  return KNOWN_FILE_EXT.test(t) && /^[a-zA-Z0-9_.\-]+$/.test(t);
}

export function checkRepo(snapshot: RepoSnapshot): Report {
  const { files, fileList } = snapshot;
  const findings: Finding[] = [];
  let seq = 0;
  const add = (f: Omit<Finding, "id">) => findings.push({ ...f, id: `f${++seq}` });

  const docPaths = Object.keys(files).filter(DOC_FILE).sort();
  const codePaths = Object.keys(files)
    .filter(CODE_FILE)
    .filter((p) => !/(^|\/)tests?\//.test(p) && !/\.(test|spec)\.[^.]+$/.test(p) && !/(^|\/)fixtures?\//.test(p) && !/(^|\/)demo\.[^.]+$/.test(p))
    .sort();

  // ---- package.json (root) ----
  let scripts: string[] = [];
  let enginesNodeMajor: number | undefined;
  let reactMajor: number | undefined;
  const pkgRaw = files["package.json"];
  if (pkgRaw) {
    try {
      const pkg = JSON.parse(pkgRaw) as {
        scripts?: Record<string, string>;
        engines?: { node?: string };
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      scripts = Object.keys(pkg.scripts ?? {});
      const nodeRange = pkg.engines?.node ?? "";
      const m = nodeRange.match(/(\d{1,2})/);
      if (m) enginesNodeMajor = parseInt(m[1], 10);
      const reactVer = pkg.dependencies?.react ?? pkg.devDependencies?.react ?? "";
      const rm = reactVer.match(/(\d{1,2})/);
      if (rm) reactMajor = parseInt(rm[1], 10);
    } catch {
      add({ check: "hygiene", severity: "warning", file: "package.json", message: "package.json is not valid JSON — RepoTruth could not read its scripts/versions." });
    }
  }

  const isIgnoredLine = (content: string, index: number) => {
    const start = content.lastIndexOf("\n", index) + 1;
    const end = content.indexOf("\n", index);
    return content.slice(start, end === -1 ? undefined : end).includes("repotruth:ignore");
  };

  // ---- dead paths + dead scripts (in docs) ----
  for (const file of docPaths) {
    const content = files[file];
    // paths in backticks
    for (const match of content.matchAll(/`([^`\n]+)`/g)) {
      if (isIgnoredLine(content, match.index ?? 0)) continue;
      const raw = match[1].trim().replace(/[:;,.]+$/, "");
      if (!isPathLike(raw)) continue;
      // file -> function() form: only check the path part
      const token = raw.split(/\s*(?:→|->)\s*/)[0].replace(/\(\)$/, "");
      if (!isPathLike(token)) continue;
      if (!pathExists(token, fileList)) {
        const sug = didYouMean(token, fileList);
        add({
          check: "paths", severity: "error", file, line: lineOf(content, match.index ?? 0),
          message: `Path \`${token}\` does not exist in this repo.`,
          ...(sug ? { suggestion: `Did you mean \`${sug}\`?`, fix: sug } : {}),
        });
      }
    }
    // scripts: npm run X / pnpm run X / yarn run X / bun run X
    if (scripts.length > 0) {
      for (const match of content.matchAll(/\b(?:npm|pnpm|yarn|bun)\s+run\s+([a-zA-Z0-9:_.\-]+)/g)) {
        if (isIgnoredLine(content, match.index ?? 0)) continue;
        const script = match[1];
        if (!scripts.includes(script)) {
          const sug = closest(script, scripts);
          add({
            check: "scripts", severity: "error", file, line: lineOf(content, match.index ?? 0),
            message: `Script \`${script}\` is not defined in package.json.`,
            ...(sug ? { suggestion: `Did you mean \`${sug}\`?`, fix: sug } : {}),
          });
        }
      }
    }
    // version drift: Node major
    if (enginesNodeMajor !== undefined) {
      for (const match of content.matchAll(/\bnode(?:\.js)?\s*(?:v|version)?\s*(\d{1,2})(?:\.\d+)?/gi)) {
        if (isIgnoredLine(content, match.index ?? 0)) continue;
        const claimed = parseInt(match[1], 10);
        if (claimed !== enginesNodeMajor) {
          add({
            check: "versions", severity: "warning", file, line: lineOf(content, match.index ?? 0),
            message: `Docs mention Node ${claimed}, but package.json engines require Node ${enginesNodeMajor}.`,
            fix: `Node ${enginesNodeMajor}`,
          });
        }
      }
    }
    if (reactMajor !== undefined) {
      for (const match of content.matchAll(/\breact\s+(\d{1,2})\b/gi)) {
        if (isIgnoredLine(content, match.index ?? 0)) continue;
        const claimed = parseInt(match[1], 10);
        if (claimed !== reactMajor) {
          add({
            check: "versions", severity: "warning", file, line: lineOf(content, match.index ?? 0),
            message: `Docs mention React ${claimed}, but package.json pins React ${reactMajor}.`,
            fix: `React ${reactMajor}`,
          });
        }
      }
    }
  }

  // ---- env drift ----
  const envExamplePath = [".env.example", ".env.sample", ".env.template", "env.example"].find((p) => files[p] !== undefined);
  const documented = new Map<string, number>(); // key -> line in env example
  if (envExamplePath) {
    files[envExamplePath].split("\n").forEach((l, i) => {
      const m = l.match(/^([A-Z_][A-Z0-9_]*)\s*=/);
      if (m) documented.set(m[1], i + 1);
    });
  }
  const used = new Map<string, { file: string; line: number }>();
  const envPatterns = [
    /process\.env\.([A-Z_][A-Z0-9_]*)/g,
    /process\.env\[['"`]([A-Z_][A-Z0-9_]*)['"`]\]/g,
    /(?:os\.environ(?:\.get)?|os\.getenv)\(\s*['"]([A-Z_][A-Z0-9_]*)['"]/g,
  ];
  for (const file of codePaths) {
    const content = files[file];
    for (const pat of envPatterns) {
      for (const match of content.matchAll(pat)) {
        if (!used.has(match[1])) used.set(match[1], { file, line: lineOf(content, match.index ?? 0) });
      }
    }
  }
  if (used.size > 0 && !envExamplePath) {
    add({
      check: "env", severity: "warning", file: "(repo root)",
      message: `Code reads ${used.size} env var(s) (${[...used.keys()].slice(0, 6).join(", ")}${used.size > 6 ? "…" : ""}) but there is no .env.example — new contributors can't discover them.`,
      fix: [...used.keys()].sort().map((k) => `${k}=`).join("\n"),
    });
  } else if (envExamplePath) {
    for (const [key, loc] of used) {
      if (!documented.has(key)) {
        add({
          check: "env", severity: "error", file: loc.file, line: loc.line,
          message: `Code reads \`${key}\` but it is missing from ${envExamplePath}.`,
          fix: `${key}=`,
        });
      }
    }
    for (const [key, line] of documented) {
      if (!used.has(key)) {
        add({
          check: "env", severity: "warning", file: envExamplePath, line,
          message: `\`${key}\` is documented in ${envExamplePath} but no scanned code reads it (may be used by external tools).`,
        });
      }
    }
  }

  // ---- hygiene ----
  if (snapshot.sampled) {
    add({
      check: "hygiene", severity: "info", file: "(repo root)",
      message: "Large repo: content was sampled (first files fetched from the tree), so env-var usage in unscanned files may be missed. Path/script existence checks still cover the full tree.",
    });
  }
  const hasAgentFile = fileList.some((f) => /(^|\/)(AGENTS|CLAUDE|GEMINI|COPILOT)\.md$/i.test(f)) || fileList.includes(".cursorrules");
  if (!hasAgentFile) {
    add({
      check: "hygiene", severity: "info", file: "(repo root)",
      message: "No AGENTS.md / CLAUDE.md found — AI agents and new contributors have no repo map. Consider adding one.",
    });
  }

  // ---- scoring ----
  const errors = findings.filter((f) => f.severity === "error").length;
  const warnings = findings.filter((f) => f.severity === "warning").length;
  const infos = findings.filter((f) => f.severity === "info").length;
  const score = Math.max(0, 100 - errors * 10 - warnings * 3);
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";

  const staleLines = new Set(findings.filter((f) => f.severity === "error" && f.line).map((f) => `${f.file}:${f.line}`));
  let staleChars = 0;
  for (const key of staleLines) {
    const [file, lineStr] = [key.slice(0, key.lastIndexOf(":")), key.slice(key.lastIndexOf(":") + 1)];
    const text = files[file]?.split("\n")[parseInt(lineStr, 10) - 1] ?? "";
    staleChars += text.length;
  }
  const staleTokensEstimate = Math.round(staleChars / 4);

  // ---- suggested patch ----
  const patchParts: string[] = [];
  const envAdds = findings.filter((f) => f.check === "env" && f.severity === "error" && f.fix).map((f) => f.fix!);
  if (envAdds.length > 0 && envExamplePath) {
    patchParts.push(`--- a/${envExamplePath}\n+++ b/${envExamplePath}\n@@ append missing env vars @@\n${envAdds.map((k) => `+${k}`).join("\n")}`);
  }
  const replacements = findings.filter((f) => f.suggestion && f.fix);
  if (replacements.length > 0) {
    patchParts.push(
      replacements.map((f) => `# ${f.file}${f.line ? `:${f.line}` : ""} — ${f.message}\n# replace with: ${f.fix}`).join("\n")
    );
  }
  const patch = patchParts.join("\n\n");

  return {
    label: snapshot.label ?? "repo",
    score,
    grade,
    findings,
    summary: { errors, warnings, infos, filesChecked: Object.keys(files).length },
    staleTokensEstimate,
    patch,
  };
}
