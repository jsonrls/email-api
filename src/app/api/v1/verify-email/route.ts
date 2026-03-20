import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  VerifyEmailRequest,
} from "@/types/api";
import type { EmailVerificationResult } from "@/lib/email-verification";
import { verifyEmail } from "@/lib/email-verification";
import { supabaseAdmin } from "@/lib/supabase";
import { sha256Hex } from "@/lib/hash";

export const runtime = "nodejs";

const corsOrigin = process.env.CORS_ORIGIN ?? "*";
const maxRequestBytes = Number(process.env.MAX_REQUEST_BYTES ?? 65536);
const overallTimeoutMs = Number(process.env.VERIFICATION_TIMEOUT_MS ?? 12000);

function getCorsHeaders(origin: string | null) {
  const allowOrigin =
    corsOrigin === "*" ? "*" : origin && origin === corsOrigin ? origin : "";

  return {
    "Access-Control-Allow-Origin": allowOrigin || "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, x-api-key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return await Promise.race([
    p,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error("VERIFICATION_TIMEOUT")), ms);
    }),
  ]);
}

function logEvent(level: "info" | "warn" | "error", event: string, fields: object) {
  // Avoid leaking secrets; only log safe identifiers.
  console.log(
    JSON.stringify({
      level,
      event,
      ...fields,
    }),
  );
}

async function consumeAndPersist(params: {
  apiKeyHash: string;
  endpoint: string;
  usageStatus: "success" | "error";
  verification: EmailVerificationResult | null;
}): Promise<{ ok: boolean; statusCode: number }> {
  const persistRes = await supabaseAdmin.rpc(
    "consume_api_key_and_persist_verification",
    {
      p_api_key_hash: params.apiKeyHash,
      p_endpoint: params.endpoint,
      p_usage_status: params.usageStatus,
      p_verification: params.verification,
    },
  );

  const persistRows = persistRes?.data as
    | { success: boolean; api_key_id: string; status_code: number }
    | Array<{ success: boolean; api_key_id: string; status_code: number }>
    | null
    | undefined;

  const persistRow = Array.isArray(persistRows) ? persistRows[0] : persistRows;
  return { ok: persistRow?.success === true, statusCode: persistRow?.status_code ?? 429 };
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request.headers.get("origin")),
  });
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const requestId = randomUUID();

  try {
    const origin = request.headers.get("origin");
    const corsHeaders = getCorsHeaders(origin);

    const apiKey = request.headers.get("x-api-key");
    if (!apiKey) {
      return NextResponse.json<ApiErrorResponse>(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Missing x-api-key header",
          },
        },
        { status: 401, headers: corsHeaders },
      );
    }

    // Content-Length check to avoid huge payloads.
    const contentLengthHeader = request.headers.get("content-length");
    const contentLength = contentLengthHeader
      ? Number(contentLengthHeader)
      : null;
    if (contentLength !== null && Number.isFinite(contentLength)) {
      if (contentLength > maxRequestBytes) {
        const apiKeyHash = sha256Hex(apiKey);
        const endpoint = request.nextUrl.pathname;

        // Best-effort: still consume + log the request as an error.
        await consumeAndPersist({
          apiKeyHash,
          endpoint,
          usageStatus: "error",
          verification: null,
        });

        return NextResponse.json<ApiErrorResponse>(
          {
            success: false,
            error: {
              code: "PAYLOAD_TOO_LARGE",
              message: `Request body too large (max ${maxRequestBytes} bytes)`,
            },
          },
          { status: 413, headers: corsHeaders },
        );
      }
    }

    const endpoint = request.nextUrl.pathname;
    const apiKeyHash = sha256Hex(apiKey);

    const quotaRes = await supabaseAdmin.rpc("check_api_key_quota", {
      p_api_key_hash: apiKeyHash,
    });

    const quotaRows = quotaRes?.data as
      | { api_key_id: string; allowed: boolean; status_code: number }
      | Array<{ api_key_id: string; allowed: boolean; status_code: number }>
      | null
      | undefined;

    const quotaRow = Array.isArray(quotaRows) ? quotaRows[0] : quotaRows;
    const allowed = quotaRow?.allowed === true;
    if (!allowed) {
      const statusCode = quotaRow?.status_code ?? 401;
      const code = statusCode === 429 ? "OVER_LIMIT" : "UNAUTHORIZED";
      return NextResponse.json<ApiErrorResponse>(
        {
          success: false,
          error: {
            code,
            message:
              code === "OVER_LIMIT"
                ? "API key request limit exceeded"
                : "Invalid API key",
          },
        },
        { status: statusCode, headers: corsHeaders },
      );
    }

    // Parse JSON safely
    let body: Partial<VerifyEmailRequest>;
    try {
      body = (await request.json()) as Partial<VerifyEmailRequest>;
    } catch {
      await consumeAndPersist({
        apiKeyHash,
        endpoint,
        usageStatus: "error",
        verification: null,
      });

      return NextResponse.json<ApiErrorResponse>(
        {
          success: false,
          error: {
            code: "BAD_REQUEST",
            message: "Invalid JSON body",
          },
        },
        { status: 400, headers: corsHeaders },
      );
    }

    if (!body.email || typeof body.email !== "string") {
      await consumeAndPersist({
        apiKeyHash,
        endpoint,
        usageStatus: "error",
        verification: null,
      });

      return NextResponse.json<ApiErrorResponse>(
        {
          success: false,
          error: {
            code: "BAD_REQUEST",
            message: "Body must include a valid email string",
          },
        },
        { status: 400, headers: corsHeaders },
      );
    }

    let result: EmailVerificationResult;
    try {
      result = await withTimeout(verifyEmail(body.email), overallTimeoutMs);
    } catch (err) {
      const isTimeout =
        err instanceof Error && err.message === "VERIFICATION_TIMEOUT";

      await consumeAndPersist({
        apiKeyHash,
        endpoint,
        usageStatus: "error",
        verification: null,
      });

      const statusCode = isTimeout ? 504 : 500;
      const code = isTimeout ? "TIMEOUT" : "INTERNAL_ERROR";

      return NextResponse.json<ApiErrorResponse>(
        {
          success: false,
          error: {
            code,
            message: isTimeout
              ? "Verification timed out"
              : "Unexpected server error",
          },
        },
        { status: statusCode, headers: corsHeaders },
      );
    }

    const persist = await consumeAndPersist({
      apiKeyHash,
      endpoint,
      usageStatus: "success",
      verification: result,
    });

    if (!persist.ok) {
      return NextResponse.json<ApiErrorResponse>(
        {
          success: false,
          error: {
            code: persist.statusCode === 429 ? "OVER_LIMIT" : "INTERNAL_ERROR",
            message:
              persist.statusCode === 429
                ? "API key request limit exceeded"
                : "Failed to persist verification",
          },
        },
        { status: persist.statusCode, headers: corsHeaders },
      );
    }

    const durationMs = Date.now() - startedAt;
    logEvent("info", "verify_email_success", {
      requestId,
      endpoint,
      durationMs,
      apiKeyHashPrefix: apiKeyHash.slice(0, 8),
      status: result.status,
      score: result.score,
    });

    return NextResponse.json<ApiSuccessResponse<EmailVerificationResult>>(
      { success: true, data: result },
      { status: 200, headers: corsHeaders },
    );
  } catch (err) {
    // Last resort catch; keep response consistent.
    const durationMs = Date.now() - startedAt;
    logEvent("error", "verify_email_unhandled", {
      requestId,
      durationMs,
      error: err instanceof Error ? err.message : String(err),
    });

    // Best-effort CORS on unhandled errors.
    const corsHeaders = getCorsHeaders(request.headers.get("origin"));
    return NextResponse.json<ApiErrorResponse>(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Unexpected server error",
        },
      },
      { status: 500, headers: corsHeaders },
    );
  }
}
