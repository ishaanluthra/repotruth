#!/usr/bin/env tsx
// RepoTruth CLI — same deterministic core as the web app, over a local folder.
// Usage: npx tsx cli/index.ts [path] [--json] [--max-warnings N]
// Exit code: 1 when errors are found (or warnings exceed the limit), else 0.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { checkRepo, type RepoSnapshot } from "../src/lib/checker.ts";

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", ".turbo"]);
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
      /(^|\/)\.env(\.(example|sample|template))?$/.test(p) ||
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
  return { files, fileList: all, label: root };
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const maxWarningsArg = args.find((a) => a.startsWith("--max-warnings"));
  const maxWarnings = maxWarningsArg?.includes("=")
    ? parseInt(maxWarningsArg.split("=")[1], 10)
    : args.includes("--max-warnings")
      ? parseInt(args[args.indexOf("--max-warnings") + 1] ?? "0", 10)
      : undefined;
  const pathArg = args.find((a) => !a.startsWith("--") && !(maxWarningsArg === a));
  const root = pathArg ? join(process.cwd(), pathArg) : process.cwd();

  const report = checkRepo(loadSnapshot(root));

  if (json) {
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
