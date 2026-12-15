#!/usr/bin/env node
// RepoTruth CLI — same deterministic core as the web app, over a local folder.
// Usage: repotruth [path] [--json] [--markdown] [--max-warnings N]
// Exit code: 1 when errors are found (or warnings exceed the limit), else 0.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { checkRepo, type Report, type RepoSnapshot } from "../src/lib/checker.ts";

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", ".turbo", ".vercel"]);
const MAX_FILES = 400;

function walk(root: string, dir: string, out: string[]): void {
  if (out.length >= MAX_FILES * 4) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(root, full, out);
    else if (entry.isFile()) out.push(relative(root, full).split(sep).join("/"));
  }
}

function loadSnapshot(root: string): RepoSnapshot {
  const all: string[] = [];
  walk(root, root, all);
  const wanted = all.filter(
    (p) =>
      /\.(md|mdx|ts|tsx|js|jsx|mjs|cjs|py)$/i.test(p) ||
      p === ".cursorrules" ||
      /(^|\/)\.env\.(example|sample|template)$/.test(p) ||
      p === "package.json" ||
      p.endsWith("/package.json")
  );
  const exact = wanted.filter((p) => /(^|\/)package\.json$/.test(p) || /\.(md|mdx)$/i.test(p) || p.includes(".env"));
  const rest = wanted.filter((p) => !exact.includes(p));
  const chosen = [...exact, ...rest].slice(0, MAX_FILES);
  const files: Record<string, string> = {};
  for (const p of chosen) {
    try {
      if (statSync(join(root, p)).size <= 256_000) files[p] = readFileSync(join(root, p), "utf8");
    } catch {
      // unreadable file: still counts for existence via fileList
    }
  }
  return { files, fileList: all, label: root, sampled: wanted.length > MAX_FILES };
}

export function formatMarkdown(report: Report): string {
  const lines = [
    "<!-- repotruth -->",
    `### 🔍 RepoTruth: ${report.score}/100 (${report.grade})`,
    "",
    `${report.summary.errors} errors · ${report.summary.warnings} warnings · ${report.summary.infos} info${report.staleTokensEstimate > 0 ? ` · ~${report.staleTokensEstimate} tokens of stale instructions re-read every agent session` : ""}`,
    "",
  ];
  if (report.findings.length === 0) {
    lines.push("✓ No stale claims found — docs, scripts, env vars and versions all match the code.");
  } else {
    lines.push("| Severity | Check | Location | Finding |", "|---|---|---|---|");
    for (const f of report.findings.slice(0, 20)) {
      const loc = f.line ? `${f.file}:${f.line}` : f.file;
      lines.push(`| ${f.severity} | ${f.check} | \`${loc}\` | ${f.message}${f.suggestion ? ` ${f.suggestion}` : ""} |`);
    }
    if (report.findings.length > 20) lines.push(`| … | … | … | _${report.findings.length - 20} more findings — run RepoTruth locally for the full report._ |`);
  }
  lines.push("", "_Checked deterministically against the code — [RepoTruth](https://github.com/ishaanluthra/repotruth)_");
  return lines.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const markdown = args.includes("--markdown");
  const maxWarningsArg = args.find((a) => a.startsWith("--max-warnings"));
  const maxWarnings = maxWarningsArg?.includes("=")
    ? parseInt(maxWarningsArg.split("=")[1], 10)
    : args.includes("--max-warnings")
      ? parseInt(args[args.indexOf("--max-warnings") + 1] ?? "0", 10)
      : undefined;
  const pathArg = args.find((a) => !a.startsWith("--") && !(maxWarningsArg === a));
  const root = pathArg ? resolve(process.cwd(), pathArg) : process.cwd();

  const report = checkRepo(loadSnapshot(root));

  if (markdown) {
    console.log(formatMarkdown(report));
  } else if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`RepoTruth  ·  ${report.label}  ·  score ${report.score}/100 (${report.grade})`);
    console.log("─".repeat(60));
    if (report.findings.length === 0) console.log("✓ No stale claims found.");
    for (const f of report.findings) {
      const icon = f.severity === "error" ? "✖" : f.severity === "warning" ? "⚠" : "ℹ";
      console.log(`${icon} ${f.file}${f.line ? `:${f.line}` : ""} [${f.check}] ${f.message}`);
      if (f.suggestion) console.log(`    → ${f.suggestion}`);
    }
    console.log("─".repeat(60));
    console.log(`${report.summary.errors} errors · ${report.summary.warnings} warnings · ${report.summary.infos} info`);
  }

  const fail =
    report.summary.errors > 0 ||
    (maxWarnings !== undefined && report.summary.warnings > maxWarnings);
  process.exit(fail ? 1 : 0);
}

main();
