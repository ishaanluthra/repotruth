import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRepo } from "../src/lib/checker.ts";
import { DEMO_SNAPSHOT } from "../src/lib/demo.ts";

test("demo repo: stale paths, dead scripts, env drift and version drift are caught", () => {
  const report = checkRepo(DEMO_SNAPSHOT);
  const byCheck = (c: string) => report.findings.filter((f) => f.check === c);
  assert.ok(byCheck("paths").some((f) => f.message.includes("src/main.ts")), "dead path src/main.ts");
  assert.ok(byCheck("paths").some((f) => f.suggestion?.includes("src/utils/formatting.ts")), "did-you-mean for renamed util");
  assert.ok(byCheck("scripts").some((f) => f.message.includes("devv")), "dead script devv");
  assert.ok(byCheck("scripts").some((f) => f.message.includes("buidl")), "dead script buidl");
  assert.ok(byCheck("env").some((f) => f.message.includes("API_KEY")), "API_KEY missing from .env.example");
  assert.ok(byCheck("env").some((f) => f.message.includes("OLD_UNUSED_KEY")), "unused documented key");
  assert.ok(byCheck("versions").length >= 2, "Node/React version drift");
  assert.ok(report.score < 60, `broken demo should score low, got ${report.score}`);
  assert.ok(report.patch.includes("API_KEY="), "patch appends missing env vars");
  assert.ok(report.staleTokensEstimate > 0, "token waste estimate present");
});

test("clean repo scores 100 with no errors", () => {
  const report = checkRepo({
    label: "clean",
    fileList: ["AGENTS.md", "package.json", ".env.example", "src/index.ts"],
    files: {
      "AGENTS.md": "# App\n\nRun `npm run dev`. Code in `src/index.ts`.",
      "package.json": JSON.stringify({ scripts: { dev: "next dev" }, engines: { node: ">=20" } }),
      ".env.example": "DATABASE_URL=",
      "src/index.ts": "export const u = process.env.DATABASE_URL;",
    },
  });
  assert.equal(report.score, 100);
  assert.equal(report.summary.errors, 0);
});

test("non-claim markdown and gitignored paths are not flagged", () => {
  const report = checkRepo({
    fileList: ["AGENTS.md", "research_notes/notes.md", "src/index.ts"],
    files: {
      "AGENTS.md": "# App\nDeps live in `node_modules/next`, secrets in `.env`, code reads `process.env.X`.",
      "research_notes/notes.md": "Other project uses `src/gone.ts` and repo `vercel/next-forge`.",
      "src/index.ts": "export const x = 1;",
    },
  });
  assert.equal(report.summary.errors, 0);
});

test("missing .env.example warns once instead of erroring per key", () => {
  const report = checkRepo({
    fileList: ["src/index.ts"],
    files: { "src/index.ts": "process.env.SECRET_KEY; process.env.OTHER;" },
  });
  const env = report.findings.filter((f) => f.check === "env");
  assert.equal(env.length, 1);
  assert.equal(env[0].severity, "warning");
});
