import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const label = (req.nextUrl.searchParams.get("label") || "AliSocialPilot Asset").slice(0, 40);
  const bg = (req.nextUrl.searchParams.get("bg") || "4f46e5").replace(/[^0-9a-fA-F]/g, "").slice(0, 6) || "4f46e5";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#${bg}"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
  </defs>
  <rect width="800" height="450" fill="url(#g)" rx="16"/>
  <circle cx="680" cy="90" r="110" fill="rgba(255,255,255,0.06)"/>
  <circle cx="120" cy="370" r="140" fill="rgba(255,255,255,0.05)"/>
  <text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui, sans-serif" font-size="30" font-weight="700">${label.replace(/[<>&"']/g, "")}</text>
  <text x="50%" y="58%" dominant-baseline="middle" text-anchor="middle" fill="rgba(255,255,255,0.72)" font-family="system-ui, sans-serif" font-size="15">AliSocialPilot AI Workspace Asset</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
