import { NextResponse } from "next/server";
import { resolveAIProvider } from "@/lib/ai-provider";
import type { SystemStatusResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/status
 * Reports whether a server-side AI provider key is configured without ever
 * exposing any secret values to the client.
 */
export async function GET(): Promise<NextResponse<SystemStatusResponse>> {
  const status = resolveAIProvider();

  return NextResponse.json(
    {
      configured: status.provider !== "none" && Boolean(status.model),
      provider: status.provider,
      model: status.model,
      availableProviders: status.availableProviders,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
