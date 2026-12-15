"use client";

import { useState } from "react";
import { LoaderCircle, SearchCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Report } from "@/lib/checker";
import { ReportView } from "./report-view";

export function CheckerClient() {
  const [url, setUrl] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function runCheck(payload: { url?: string; demo?: boolean }) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { report?: Report; error?: string };
      if (!res.ok || !data.report) throw new Error(data.error ?? "Check failed.");
      setReport(data.report);
    } catch (err) {
      setReport(null);
      setError(err instanceof Error ? err.message : "Check failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Check a repo</CardTitle>
          <CardDescription>
            Paste any public GitHub repo URL. We verify every path, script, env var and version claim in its
            AGENTS.md, CLAUDE.md, README and docs against the code itself — no signup, no install.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runCheck({ url });
            }}
            className="flex flex-col gap-4"
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="repo-url">GitHub repository URL</FieldLabel>
                <Input
                  id="repo-url"
                  placeholder="https://github.com/owner/repo"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  inputMode="url"
                  aria-invalid={error ? true : undefined}
                />
              </Field>
            </FieldGroup>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={loading || !url.trim()}>
                {loading ? <LoaderCircle data-icon="inline-start" className="animate-spin" /> : <SearchCheck data-icon="inline-start" />}
                {loading ? "Checking…" : "Check repo"}
              </Button>
              <Button type="button" variant="outline" disabled={loading} onClick={() => void runCheck({ demo: true })}>
                Try the broken demo repo
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={() => void runCheck({ url: "https://github.com/ishaanluthra/repotruth" })}
              >
                Check RepoTruth itself
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading && (
        <div className="flex flex-col gap-3" aria-label="Loading report">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Could not check that repo</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {report && !loading && <ReportView report={report} />}
    </div>
  );
}
