"use client";

import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { Report } from "@/lib/checker";

const severityBadge = {
  error: "destructive" as const,
  warning: "secondary" as const,
  info: "outline" as const,
};

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "Copied!" : label}
    </Button>
  );
}

export function ReportView({ report }: { report: Report }) {
  const { summary } = report;
  const badgeMd =
    report.label.includes("/") && !report.label.includes(" ")
      ? `![repotruth](https://${typeof window !== "undefined" ? window.location.host : "localhost:3000"}/badge/${report.label})`
      : null;

  const agentPrompt = [
    `Fix these stale claims in ${report.label} (RepoTruth score ${report.score}/${report.grade}):`,
    ...report.findings
      .filter((f) => f.severity !== "info")
      .map((f) => `- ${f.file}${f.line ? `:${f.line}` : ""} [${f.check}] ${f.message}${f.suggestion ? ` ${f.suggestion}` : ""}`),
  ].join("\n");

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-3">
            <span className="text-4xl font-bold tabular-nums">{report.score}</span>
            <Badge variant={report.score >= 75 ? "default" : report.score >= 50 ? "secondary" : "destructive"}>
              Grade {report.grade}
            </Badge>
            <span className="text-muted-foreground text-base font-normal">{report.label}</span>
          </CardTitle>
          <CardDescription>
            {summary.errors} errors · {summary.warnings} warnings · {summary.infos} info ·{" "}
            {summary.filesChecked} files checked
            {report.staleTokensEstimate > 0 && (
              <>
                {" · ~"}
                {report.staleTokensEstimate} tokens of stale instructions re-read by agents every session
              </>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <CopyButton text={agentPrompt} label="Copy fix prompt for your AI agent" />
          {report.patch && <CopyButton text={report.patch} label="Copy suggested patch" />}
          {badgeMd && <CopyButton text={badgeMd} label="Copy README badge" />}
          {badgeMd && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/badge/${report.label}`} alt="RepoTruth badge preview" className="h-5 self-center" />
          )}
        </CardContent>
      </Card>

      {report.findings.length === 0 ? (
        <Alert>
          <AlertTitle>Nothing stale found</AlertTitle>
          <AlertDescription>Every checked path, script, env var and version in this repo matches reality.</AlertDescription>
        </Alert>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Findings</CardTitle>
            <CardDescription>Dead paths, dead scripts, env drift and version drift — checked deterministically against the repo itself.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {report.findings.map((f) => (
              <div key={f.id} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={severityBadge[f.severity]}>{f.severity}</Badge>
                  <Badge variant="outline">{f.check}</Badge>
                  <span className="text-muted-foreground font-mono text-xs">
                    {f.file}
                    {f.line ? `:${f.line}` : ""}
                  </span>
                </div>
                <p className="text-sm">{f.message}</p>
                {f.suggestion && <p className="text-muted-foreground text-sm">{f.suggestion}</p>}
                <Separator />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
