import { NextRequest, NextResponse } from "next/server";
import {
  generateAIReply,
  ProviderConfigError,
  ProviderRequestError,
} from "@/lib/ai-provider";
import { ULTRON_META } from "@/config/ultron";
import type {
  ChatApiErrorResponse,
  ChatApiRequest,
  ChatApiSuccessResponse,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isValidRequest(body: unknown): body is ChatApiRequest {
  if (!body || typeof body !== "object") return false;
  const candidate = body as { messages?: unknown };
  if (!Array.isArray(candidate.messages) || candidate.messages.length === 0) {
    return false;
  }

  return candidate.messages.every((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const msg = entry as { role?: unknown; content?: unknown };
    return (
      (msg.role === "user" || msg.role === "assistant") &&
      typeof msg.content === "string" &&
      msg.content.trim().length > 0 &&
      msg.content.length <= ULTRON_META.maxMessageLength
    );
  });
}

/**
 * POST /api/chat
 * Secure server-side proxy to a real AI provider (Groq or OpenAI).
 * Never returns fake or mocked AI responses.
 */
export async function POST(
  request: NextRequest
): Promise<NextResponse<ChatApiSuccessResponse | ChatApiErrorResponse>> {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "Invalid JSON request body.",
        code: "INVALID_REQUEST",
      },
      { status: 400 }
    );
  }

  if (!isValidRequest(payload)) {
    return NextResponse.json(
      {
        error: `Please provide 1 or more valid messages (each up to ${ULTRON_META.maxMessageLength} characters).`,
        code: "INVALID_REQUEST",
      },
      { status: 400 }
    );
  }

  const trimmedHistory = payload.messages
    .slice(-ULTRON_META.maxHistoryMessages)
    .map((m) => ({
      role: m.role,
      content: m.content.trim(),
    }));

  const lastMessage = trimmedHistory[trimmedHistory.length - 1];
  if (!lastMessage || lastMessage.role !== "user") {
    return NextResponse.json(
      {
        error: "The latest message must come from the user.",
        code: "INVALID_REQUEST",
      },
      { status: 400 }
    );
  }

  try {
    const result = await generateAIReply(trimmedHistory);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ProviderConfigError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          hint: error.hint,
        },
        { status: 503 }
      );
    }

    if (error instanceof ProviderRequestError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
          hint:
            error.hint ??
            "Verify your API key, model name, and quota in .env.local.",
        },
        { status: error.status }
      );
    }

    console.error(
      "[ULTRON /api/chat] Unexpected error:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      {
        error: "An unexpected server error occurred while contacting the AI provider.",
        code: "PROVIDER_ERROR",
      },
      { status: 500 }
    );
  }
}
