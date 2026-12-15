import { checkRepo } from "@/lib/checker";
import { fetchRepoSnapshot } from "@/lib/github";

// Live shields.io-style SVG badge: /badge/owner/repo  →  repotruth: 84/B
export async function GET(_request: Request, { params }: { params: Promise<{ owner: string; repo: string }> }) {
  const { owner, repo } = await params;
  let label = "repotruth";
  let value = "unknown";
  let color = "#9f9f9f";
  try {
    const snapshot = await fetchRepoSnapshot(`${owner}/${repo}`);
    const report = checkRepo(snapshot);
    label = `repotruth ${report.score}/${report.grade}`;
    value = report.score >= 75 ? "passing" : report.score >= 50 ? "stale" : "rotting";
    color = report.score >= 90 ? "#2ea44f" : report.score >= 75 ? "#4c1" : report.score >= 50 ? "#dfb317" : "#e05d44";
  } catch (err) {
    if (err instanceof Error && /rate limit/i.test(err.message)) value = "rate limited";
  }

  const leftW = label.length * 7 + 16;
  const rightW = value.length * 7 + 16;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${leftW + rightW}" height="20" role="img" aria-label="${label}: ${value}">
  <title>${label}: ${value}</title>
  <rect width="${leftW}" height="20" fill="#555"/>
  <rect x="${leftW}" width="${rightW}" height="20" fill="${color}"/>
  <g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11">
    <text x="8" y="14">${label}</text>
    <text x="${leftW + 8}" y="14">${value}</text>
  </g>
</svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
