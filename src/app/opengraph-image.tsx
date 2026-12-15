import { ImageResponse } from "next/og";

export const alt = "RepoTruth — your repo docs are lying to your AI agent";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0a0a0a",
          color: "#fafafa",
          padding: "64px",
          textAlign: "center",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, color: "#a3a3a3", marginBottom: 24 }}>
          Paste a repo URL · Get a truth score
        </div>
        <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.1, maxWidth: 1000 }}>
          Your repo docs are lying to your AI agent.
        </div>
        <div style={{ fontSize: 30, color: "#d4d4d4", marginTop: 32, maxWidth: 950 }}>
          RepoTruth verifies paths, scripts, env vars and versions in AGENTS.md / CLAUDE.md / README against the code itself — with the fixes.
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 40 }}>
          <div style={{ fontSize: 22, backgroundColor: "#262626", borderRadius: 999, padding: "10px 22px" }}>
            Dead paths
          </div>
          <div style={{ fontSize: 22, backgroundColor: "#262626", borderRadius: 999, padding: "10px 22px" }}>
            Dead scripts
          </div>
          <div style={{ fontSize: 22, backgroundColor: "#262626", borderRadius: 999, padding: "10px 22px" }}>
            Env drift
          </div>
          <div style={{ fontSize: 22, backgroundColor: "#262626", borderRadius: 999, padding: "10px 22px" }}>
            Version drift
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
