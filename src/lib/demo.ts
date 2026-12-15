// Built-in intentionally-broken sample repo so the demo works with zero network.

import type { RepoSnapshot } from "./checker";

export const DEMO_SNAPSHOT: RepoSnapshot = {
  label: "demo/sample-app (intentionally stale)",
  fileList: [
    "AGENTS.md",
    "README.md",
    "package.json",
    ".env.example",
    "src/index.ts",
    "src/db/client.ts",
    "src/utils/formatting.ts",
  ],
  files: {
    "AGENTS.md": [
      "# Sample App",
      "",
      "Entry point: `src/main.ts`. String helpers live in `src/utils/format.ts`.",
      "Run the dev server with `npm run devv`.",
      "Database code lives in `src/db/client.ts`. Requires Node 16.",
    ].join("\n"),
    "README.md": [
      "# Sample App",
      "",
      "## Quick start",
      "",
      "```bash",
      "npm run buidl",
      "cp .env.example .env",
      "```",
      "",
      "Built with React 17 and Node 16.",
    ].join("\n"),
    "package.json": JSON.stringify(
      {
        name: "sample-app",
        engines: { node: ">=20" },
        scripts: { dev: "next dev", build: "next build", test: "vitest" },
        dependencies: { react: "^19.0.0", next: "^16.0.0" },
      },
      null,
      2
    ),
    ".env.example": ["DATABASE_URL=", "OLD_UNUSED_KEY="].join("\n"),
    "src/index.ts": [
      'const apiKey = process.env.API_KEY;',
      'const region = process.env.AWS_REGION;',
      'export const key = apiKey ?? region;',
    ].join("\n"),
    "src/db/client.ts": "export const dbUrl = process.env.DATABASE_URL;",
    "src/utils/formatting.ts": "export const formatDate = (d: Date) => d.toISOString();",
  },
};
