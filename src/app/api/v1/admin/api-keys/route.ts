import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { validate as validateEmail } from "email-validator";
import { supabaseAdmin } from "@/lib/supabase";
import { sha256Hex } from "@/lib/hash";
import type { ApiErrorResponse, ApiSuccessResponse } from "@/types/api";

export const runtime = "nodejs";

const corsOrigin = process.env.CORS_ORIGIN ?? "*";
const adminHeaderName = "x-admin-api-key";
const expectedAdminApiKey = process.env.ADMIN_API_KEY;

function getCorsHeaders(origin: string | null) {
  const allowOrigin =
    corsOrigin === "*"
      ? "*"
      : origin && origin === corsOrigin
        ? origin
        : "";

  return {
    "Access-Control-Allow-Origin": allowOrigin || "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "content-type, x-api-key, x-admin-api-key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonError(
  status: number,
  code: string,
  message: string,
  headers: HeadersInit,
) {
  return NextResponse.json<ApiErrorResponse>(
    {
      success: false,
      error: { code, message },
    },
    { status, headers },
  );
}

type ProvisionApiKeyRequest = {
  email: string;
  requests_limit?: number;
};

type ProvisionApiKeyResponseData = {
  id: string;
  api_key: string; // raw key returned once
  email: string;
  requests_limit: number;
};

function generateRawApiKey() {
  // URL-safe, short, and high-entropy. Treat as a secret.
  return randomBytes(32).toString("base64url");
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request.headers.get("origin")),
  });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);

  // Keep provisioning strictly server-side/internal.
  const provided = request.headers.get(adminHeaderName);
  if (!expectedAdminApiKey || !provided || provided !== expectedAdminApiKey) {
    return jsonError(401, "UNAUTHORIZED", "Invalid admin API key", corsHeaders);
  }

  let body: ProvisionApiKeyRequest;
  try {
    body = (await request.json()) as ProvisionApiKeyRequest;
  } catch {
    return jsonError(400, "BAD_REQUEST", "Invalid JSON body", corsHeaders);
  }

  if (!body?.email || typeof body.email !== "string") {
    return jsonError(400, "BAD_REQUEST", "Body must include an email", corsHeaders);
  }

  const normalizedEmail = body.email.trim().toLowerCase();
  if (!validateEmail(normalizedEmail)) {
    return jsonError(400, "BAD_REQUEST", "Invalid email", corsHeaders);
  }

  const requestsLimit = body.requests_limit ?? 1000;
  if (
    typeof requestsLimit !== "number" ||
    !Number.isFinite(requestsLimit) ||
    requestsLimit <= 0
  ) {
    return jsonError(
      400,
      "BAD_REQUEST",
      "requests_limit must be a positive number",
      corsHeaders,
    );
  }

  const apiKey = generateRawApiKey();
  const apiKeyHash = sha256Hex(apiKey);

  // Insert into the shared service DB; customer isolation is by API key hash + quota/RPC.
  const insertRes = await supabaseAdmin
    .from("api_keys")
    .insert({
      key_hash: apiKeyHash,
      email: normalizedEmail,
      requests_limit: Math.floor(requestsLimit),
    })
    .select("id, requests_limit, email")
    .single();

  if (insertRes.error) {
    // Most likely unique constraint violation (hash collision is practically impossible).
    return jsonError(500, "INTERNAL_ERROR", "Failed to provision API key", corsHeaders);
  }

  const row = insertRes.data as {
    id: string;
    requests_limit: number;
    email: string;
  };

  const res: ApiSuccessResponse<ProvisionApiKeyResponseData> = {
    success: true,
    data: {
      id: row.id,
      api_key: apiKey,
      email: row.email,
      requests_limit: row.requests_limit,
    },
  };

  return NextResponse.json(res, { status: 200, headers: corsHeaders });
}

