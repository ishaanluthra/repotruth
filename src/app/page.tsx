import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckerClient } from "@/components/checker-client";

const HOW = [
  {
    title: "1. Paste a repo URL",
    body: "Any public GitHub repo. Like gitingest/gitdiagram, it starts from the URL — nothing to install, no clone, no signup.",
  },
  {
    title: "2. We verify its claims",
    body: "Paths in AGENTS.md/CLAUDE.md/README/docs, npm scripts, versions, and env vars the code reads vs .env.example — all checked deterministically against the repo.",
  },
  {
    title: "3. Get a score + the fixes",
    body: "A 0–100 truth score, every stale claim with did-you-mean fixes, a copy-paste patch, a prompt for your AI agent, and a live README badge.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center gap-10 px-4 py-12 sm:px-6">
      <header className="flex flex-col items-center gap-4 text-center">
        <Badge variant="secondary">Open source · MIT · deterministic — no LLM guesswork</Badge>
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Your repo docs are lying to your AI agent.
        </h1>
        <p className="text-muted-foreground max-w-2xl text-lg text-pretty">
          Agents trust <code className="font-mono text-base">AGENTS.md</code>, <code className="font-mono text-base">CLAUDE.md</code> and
          your README as ground truth — then confidently run deleted scripts and edit renamed files. RepoTruth
          checks every verifiable claim against the code and hands you the fixes.
        </p>
      </header>

      <CheckerClient />

      <section className="grid w-full gap-4 sm:grid-cols-3" aria-label="How it works">
        {HOW.map((h) => (
          <Card key={h.title}>
            <CardHeader>
              <CardTitle className="text-base">{h.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-sm">{h.body}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="text-muted-foreground flex flex-col items-center gap-2 pb-4 text-center text-sm">
        <p>
          Prefer the terminal? <code className="font-mono">npx tsx cli/index.ts /path/to/repo</code> runs the same
          checks locally.
        </p>
        <p>Checks: dead paths · dead scripts · env drift · version drift · missing agent map. Private repos and clone-free web checks only — files are read from GitHub, never stored.</p>
      </section>
    </main>
  );
}
