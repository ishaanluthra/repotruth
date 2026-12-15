#!/usr/bin/env node

// cli/index.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

// src/lib/checker.ts
var DOC_FILE = (p) => {
  const base = p.split("/").pop() ?? p;
  if (/^(AGENTS|CLAUDE|GEMINI|COPILOT|README)(\..*)?$/i.test(base) && !p.includes("/")) return true;
  if (/^(AGENTS|CLAUDE|GEMINI|COPILOT)\.md$/i.test(base)) return true;
  if (p.startsWith("docs/") && /\.(md|mdx)$/i.test(p)) return true;
  if (p === ".cursorrules" || p.startsWith(".github/") && /\.(md|mdx)$/i.test(p)) return true;
  return false;
};
var CODE_FILE = (p) => /\.(ts|tsx|js|jsx|mjs|cjs|py)$/i.test(p);
function lineOf(content, index) {
  return content.slice(0, index).split("\n").length;
}
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[m][n];
}
function closest(word, candidates) {
  let best, bestDist = Infinity;
  for (const c of candidates) {
    const d = levenshtein(word.toLowerCase(), c.toLowerCase());
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return bestDist <= 3 ? best : void 0;
}
function pathExists(token, fileList) {
  const t = token.replace(/^\.\//, "").replace(/\/$/, "");
  if (fileList.includes(t)) return true;
  if (fileList.some((f) => f.startsWith(t + "/"))) return true;
  if (!t.includes("/") && fileList.some((f) => f.endsWith("/" + t))) return true;
  return false;
}
function didYouMean(token, fileList) {
  const base = token.split("/").pop() ?? token;
  const sameBase = fileList.find((f) => (f.split("/").pop() ?? f) === base);
  if (sameBase) return sameBase;
  const stem = base.replace(/\.[^.]+$/, "");
  const ext = base.slice(stem.length);
  const stemMatch = fileList.find((f) => {
    const b = f.split("/").pop() ?? f;
    const s = b.replace(/\.[^.]+$/, "");
    return b.endsWith(ext) && (s.startsWith(stem) || stem.startsWith(s));
  });
  if (stemMatch) return stemMatch;
  const near = closest(base, fileList.map((f) => f.split("/").pop() ?? f));
  return near ? fileList.find((f) => (f.split("/").pop() ?? f) === near) : void 0;
}
var KNOWN_FILE_EXT = /\.(md|mdx|json|ts|tsx|js|jsx|mjs|cjs|py|ya?ml|toml|txt|html?|css|sh|lock|mod)$/i;
var GENERIC_BARE_NAMES = /* @__PURE__ */ new Set(["AGENTS.md", "CLAUDE.md", "GEMINI.md", "COPILOT.md", "README.md", "package.json", "LICENSE"]);
function isPathLike(token) {
  const t = token.trim();
  if (!t || /\s/.test(t)) return false;
  if (/^(https?:|mailto:|#|\/)/.test(t)) return false;
  if (/[*?[\]{}<>]/.test(t)) return false;
  if (/^(npm|pnpm|yarn|bun|node|git|cd|&&|\||sudo|npx)\b/.test(t)) return false;
  if (t === ".env" || t.startsWith("node_modules/") || t.startsWith("process.")) return false;
  if (/^[A-Z_][A-Z0-9_]*$/.test(t)) return false;
  if (t.includes("/")) return /^[a-zA-Z0-9_.\-/]+$/.test(t);
  if (GENERIC_BARE_NAMES.has(t)) return false;
  return KNOWN_FILE_EXT.test(t) && /^[a-zA-Z0-9_.\-]+$/.test(t);
}
function checkRepo(snapshot) {
  const { files, fileList } = snapshot;
  const findings = [];
  let seq = 0;
  const add = (f) => findings.push({ ...f, id: `f${++seq}` });
  const docPaths = Object.keys(files).filter(DOC_FILE).sort();
  const codePaths = Object.keys(files).filter(CODE_FILE).filter((p) => !/(^|\/)tests?\//.test(p) && !/\.(test|spec)\.[^.]+$/.test(p) && !/(^|\/)fixtures?\//.test(p) && !/(^|\/)demo\.[^.]+$/.test(p)).sort();
  let scripts = [];
  let enginesNodeMajor;
  let reactMajor;
  const pkgRaw = files["package.json"];
  if (pkgRaw) {
    try {
      const pkg = JSON.parse(pkgRaw);
      scripts = Object.keys(pkg.scripts ?? {});
      const nodeRange = pkg.engines?.node ?? "";
      const m = nodeRange.match(/(\d{1,2})/);
      if (m) enginesNodeMajor = parseInt(m[1], 10);
      const reactVer = pkg.dependencies?.react ?? pkg.devDependencies?.react ?? "";
      const rm = reactVer.match(/(\d{1,2})/);
      if (rm) reactMajor = parseInt(rm[1], 10);
    } catch {
      add({ check: "hygiene", severity: "warning", file: "package.json", message: "package.json is not valid JSON \u2014 RepoTruth could not read its scripts/versions." });
    }
  }
  const isIgnoredLine = (content, index) => {
    const start = content.lastIndexOf("\n", index) + 1;
    const end = content.indexOf("\n", index);
    return content.slice(start, end === -1 ? void 0 : end).includes("repotruth:ignore");
  };
  for (const file of docPaths) {
    const content = files[file];
    for (const match of content.matchAll(/`([^`\n]+)`/g)) {
      if (isIgnoredLine(content, match.index ?? 0)) continue;
      const raw = match[1].trim().replace(/[:;,.]+$/, "");
      if (!isPathLike(raw)) continue;
      const token = raw.split(/\s*(?:→|->)\s*/)[0].replace(/\(\)$/, "");
      if (!isPathLike(token)) continue;
      if (!pathExists(token, fileList)) {
        const sug = didYouMean(token, fileList);
        add({
          check: "paths",
          severity: "error",
          file,
          line: lineOf(content, match.index ?? 0),
          message: `Path \`${token}\` does not exist in this repo.`,
          ...sug ? { suggestion: `Did you mean \`${sug}\`?`, fix: sug } : {}
        });
      }
    }
    if (scripts.length > 0) {
      for (const match of content.matchAll(/\b(?:npm|pnpm|yarn|bun)\s+run\s+([a-zA-Z0-9:_.\-]+)/g)) {
        if (isIgnoredLine(content, match.index ?? 0)) continue;
        const script = match[1];
        if (!scripts.includes(script)) {
          const sug = closest(script, scripts);
          add({
            check: "scripts",
            severity: "error",
            file,
            line: lineOf(content, match.index ?? 0),
            message: `Script \`${script}\` is not defined in package.json.`,
            ...sug ? { suggestion: `Did you mean \`${sug}\`?`, fix: sug } : {}
          });
        }
      }
    }
    if (enginesNodeMajor !== void 0) {
      for (const match of content.matchAll(/\bnode(?:\.js)?\s*(?:v|version)?\s*(\d{1,2})(?:\.\d+)?/gi)) {
        if (isIgnoredLine(content, match.index ?? 0)) continue;
        const claimed = parseInt(match[1], 10);
        if (claimed !== enginesNodeMajor) {
          add({
            check: "versions",
            severity: "warning",
            file,
            line: lineOf(content, match.index ?? 0),
            message: `Docs mention Node ${claimed}, but package.json engines require Node ${enginesNodeMajor}.`,
            fix: `Node ${enginesNodeMajor}`
          });
        }
      }
    }
    if (reactMajor !== void 0) {
      for (const match of content.matchAll(/\breact\s+(\d{1,2})\b/gi)) {
        if (isIgnoredLine(content, match.index ?? 0)) continue;
        const claimed = parseInt(match[1], 10);
        if (claimed !== reactMajor) {
          add({
            check: "versions",
            severity: "warning",
            file,
            line: lineOf(content, match.index ?? 0),
            message: `Docs mention React ${claimed}, but package.json pins React ${reactMajor}.`,
            fix: `React ${reactMajor}`
          });
        }
      }
    }
  }
  const envExamplePath = [".env.example", ".env.sample", ".env.template", "env.example"].find((p) => files[p] !== void 0);
  const documented = /* @__PURE__ */ new Map();
  if (envExamplePath) {
    files[envExamplePath].split("\n").forEach((l, i) => {
      const m = l.match(/^([A-Z_][A-Z0-9_]*)\s*=/);
      if (m) documented.set(m[1], i + 1);
    });
  }
  const used = /* @__PURE__ */ new Map();
  const envPatterns = [
    /process\.env\.([A-Z_][A-Z0-9_]*)/g,
    /process\.env\[['"`]([A-Z_][A-Z0-9_]*)['"`]\]/g,
    /(?:os\.environ(?:\.get)?|os\.getenv)\(\s*['"]([A-Z_][A-Z0-9_]*)['"]/g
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
      check: "env",
      severity: "warning",
      file: "(repo root)",
      message: `Code reads ${used.size} env var(s) (${[...used.keys()].slice(0, 6).join(", ")}${used.size > 6 ? "\u2026" : ""}) but there is no .env.example \u2014 new contributors can't discover them.`,
      fix: [...used.keys()].sort().map((k) => `${k}=`).join("\n")
    });
  } else if (envExamplePath) {
    for (const [key, loc] of used) {
      if (!documented.has(key)) {
        add({
          check: "env",
          severity: "error",
          file: loc.file,
          line: loc.line,
          message: `Code reads \`${key}\` but it is missing from ${envExamplePath}.`,
          fix: `${key}=`
        });
      }
    }
    for (const [key, line] of documented) {
      if (!used.has(key)) {
        add({
          check: "env",
          severity: "warning",
          file: envExamplePath,
          line,
          message: `\`${key}\` is documented in ${envExamplePath} but no scanned code reads it (may be used by external tools).`
        });
      }
    }
  }
  if (snapshot.sampled) {
    add({
      check: "hygiene",
      severity: "info",
      file: "(repo root)",
      message: "Large repo: content was sampled (first files fetched from the tree), so env-var usage in unscanned files may be missed. Path/script existence checks still cover the full tree."
    });
  }
  const hasAgentFile = fileList.some((f) => /(^|\/)(AGENTS|CLAUDE|GEMINI|COPILOT)\.md$/i.test(f)) || fileList.includes(".cursorrules");
  if (!hasAgentFile) {
    add({
      check: "hygiene",
      severity: "info",
      file: "(repo root)",
      message: "No AGENTS.md / CLAUDE.md found \u2014 AI agents and new contributors have no repo map. Consider adding one."
    });
  }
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
  const patchParts = [];
  const envAdds = findings.filter((f) => f.check === "env" && f.severity === "error" && f.fix).map((f) => f.fix);
  if (envAdds.length > 0 && envExamplePath) {
    patchParts.push(`--- a/${envExamplePath}
+++ b/${envExamplePath}
@@ append missing env vars @@
${envAdds.map((k) => `+${k}`).join("\n")}`);
  }
  const replacements = findings.filter((f) => f.suggestion && f.fix);
  if (replacements.length > 0) {
    patchParts.push(
      replacements.map((f) => `# ${f.file}${f.line ? `:${f.line}` : ""} \u2014 ${f.message}
# replace with: ${f.fix}`).join("\n")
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
    patch
  };
}

// cli/index.ts
var SKIP_DIRS = /* @__PURE__ */ new Set(["node_modules", ".git", ".next", "dist", "build", ".turbo", ".vercel"]);
var MAX_FILES = 400;
function walk(root, dir, out) {
  if (out.length >= MAX_FILES * 4) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(root, full, out);
    else if (entry.isFile()) out.push(relative(root, full).split(sep).join("/"));
  }
}
function loadSnapshot(root) {
  const all = [];
  walk(root, root, all);
  const wanted = all.filter(
    (p) => /\.(md|mdx|ts|tsx|js|jsx|mjs|cjs|py)$/i.test(p) || p === ".cursorrules" || /(^|\/)\.env\.(example|sample|template)$/.test(p) || p === "package.json" || p.endsWith("/package.json")
  );
  const exact = wanted.filter((p) => /(^|\/)package\.json$/.test(p) || /\.(md|mdx)$/i.test(p) || p.includes(".env"));
  const rest = wanted.filter((p) => !exact.includes(p));
  const chosen = [...exact, ...rest].slice(0, MAX_FILES);
  const files = {};
  for (const p of chosen) {
    try {
      if (statSync(join(root, p)).size <= 256e3) files[p] = readFileSync(join(root, p), "utf8");
    } catch {
    }
  }
  return { files, fileList: all, label: root, sampled: wanted.length > MAX_FILES };
}
function formatMarkdown(report) {
  const lines = [
    "<!-- repotruth -->",
    `### \u{1F50D} RepoTruth: ${report.score}/100 (${report.grade})`,
    "",
    `${report.summary.errors} errors \xB7 ${report.summary.warnings} warnings \xB7 ${report.summary.infos} info${report.staleTokensEstimate > 0 ? ` \xB7 ~${report.staleTokensEstimate} tokens of stale instructions re-read every agent session` : ""}`,
    ""
  ];
  if (report.findings.length === 0) {
    lines.push("\u2713 No stale claims found \u2014 docs, scripts, env vars and versions all match the code.");
  } else {
    lines.push("| Severity | Check | Location | Finding |", "|---|---|---|---|");
    for (const f of report.findings.slice(0, 20)) {
      const loc = f.line ? `${f.file}:${f.line}` : f.file;
      lines.push(`| ${f.severity} | ${f.check} | \`${loc}\` | ${f.message}${f.suggestion ? ` ${f.suggestion}` : ""} |`);
    }
    if (report.findings.length > 20) lines.push(`| \u2026 | \u2026 | \u2026 | _${report.findings.length - 20} more findings \u2014 run RepoTruth locally for the full report._ |`);
  }
  lines.push("", "_Checked deterministically against the code \u2014 [RepoTruth](https://github.com/ishaanluthra/repotruth)_");
  return lines.join("\n");
}
function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const markdown = args.includes("--markdown");
  const maxWarningsArg = args.find((a) => a.startsWith("--max-warnings"));
  const maxWarnings = maxWarningsArg?.includes("=") ? parseInt(maxWarningsArg.split("=")[1], 10) : args.includes("--max-warnings") ? parseInt(args[args.indexOf("--max-warnings") + 1] ?? "0", 10) : void 0;
  const pathArg = args.find((a) => !a.startsWith("--") && !(maxWarningsArg === a));
  const root = pathArg ? resolve(process.cwd(), pathArg) : process.cwd();
  const report = checkRepo(loadSnapshot(root));
  if (markdown) {
    console.log(formatMarkdown(report));
  } else if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`RepoTruth  \xB7  ${report.label}  \xB7  score ${report.score}/100 (${report.grade})`);
    console.log("\u2500".repeat(60));
    if (report.findings.length === 0) console.log("\u2713 No stale claims found.");
    for (const f of report.findings) {
      const icon = f.severity === "error" ? "\u2716" : f.severity === "warning" ? "\u26A0" : "\u2139";
      console.log(`${icon} ${f.file}${f.line ? `:${f.line}` : ""} [${f.check}] ${f.message}`);
      if (f.suggestion) console.log(`    \u2192 ${f.suggestion}`);
    }
    console.log("\u2500".repeat(60));
    console.log(`${report.summary.errors} errors \xB7 ${report.summary.warnings} warnings \xB7 ${report.summary.infos} info`);
  }
  const fail = report.summary.errors > 0 || maxWarnings !== void 0 && report.summary.warnings > maxWarnings;
  process.exit(fail ? 1 : 0);
}
main();
export {
  formatMarkdown
};
