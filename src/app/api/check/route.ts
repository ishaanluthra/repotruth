import { NextResponse } from "next/server";
import { checkRepo } from "@/lib/checker";
import { DEMO_SNAPSHOT } from "@/lib/demo";
import { fetchRepoSnapshot } from "@/lib/github";

export async function POST(request: Request) {
  let body: { url?: string; demo?: boolean };
  try {
    body = (await request.json()) as { url?: string; demo?: boolean };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    if (body.demo) {
      return NextResponse.json({ report: checkRepo(DEMO_SNAPSHOT) });
    }
    if (!body.url?.trim()) {
      return NextResponse.json({ error: "Provide a GitHub repo URL, or use the demo." }, { status: 400 });
    }
    const snapshot = await fetchRepoSnapshot(body.url);
    return NextResponse.json({ report: checkRepo(snapshot) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Something went wrong while checking that repo.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
