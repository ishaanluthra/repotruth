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

test("generic filename mentions, member refs, examples and fake test env vars are not flagged", () => {
  const report = checkRepo({
    fileList: ["README.md", "package.json", ".env.example", "src/index.ts", "tests/x.test.ts"],
    files: {
      "README.md": [
        "Works with `AGENTS.md`, `CLAUDE.md` and `GEMINI.md` files.",
        "E.g. the dead script `npm run buidl` <!-- repotruth:ignore -->",
        "Types like `Finding.check` are code, not paths.",
      ].join("\n"),
      "package.json": JSON.stringify({ scripts: { dev: "x" } }),
      ".env.example": "REAL_KEY=",
      "src/index.ts": "export const k = process.env.REAL_KEY; export const f = process.env.FAKE_IN_PROD;",
      "tests/x.test.ts": "process.env.ONLY_IN_TESTS; process.env.FAKE_IN_PROD;",
    },
  });
  // FAKE_IN_PROD appears in real code too, so exactly one env error (for it), none for ONLY_IN_TESTS
  const envErrors = report.findings.filter((f) => f.check === "env" && f.severity === "error");
  assert.equal(envErrors.length, 1);
  assert.ok(envErrors[0].message.includes("FAKE_IN_PROD"));
  assert.equal(report.findings.filter((f) => f.check === "paths").length, 0);
  assert.equal(report.findings.filter((f) => f.check === "scripts").length, 0);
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
