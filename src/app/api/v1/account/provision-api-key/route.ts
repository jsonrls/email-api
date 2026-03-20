import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { sha256Hex } from "@/lib/hash";

import type { ApiErrorResponse, ApiSuccessResponse } from "@/types/api";

export const runtime = "nodejs";

const corsOrigin = process.env.CORS_ORIGIN ?? "*";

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
    "Access-Control-Allow-Headers": "content-type, authorization",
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
    { success: false, error: { code, message } },
    { status, headers },
  );
}

function generateRawApiKey() {
  // URL-safe, high-entropy token. Treat as a secret.
  return randomBytes(32).toString("base64url");
}

function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const [scheme, token] = authHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer") return null;
  if (!token) return null;
  return token.trim();
}

type ProvisionResponseData =
  | {
      api_key: string | null;
      id: string;
      requests_limit: number;
    }
  | null;

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request.headers.get("origin")),
  });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);

  const authHeader = request.headers.get("authorization");
  const accessToken = extractBearerToken(authHeader);
  if (!accessToken) {
    return jsonError(401, "UNAUTHORIZED", "Missing bearer access token", corsHeaders);
  }

  const userRes = await supabaseAdmin.auth.getUser(accessToken);
  const user = userRes.data.user;
  if (!user) {
    return jsonError(401, "UNAUTHORIZED", "Invalid access token", corsHeaders);
  }

  // Only one API key row per user. If it exists already, return meta (api_key=null).
  const existingRes = await supabaseAdmin
    .from("api_keys")
    .select("id,requests_limit,user_id,email")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingRes.error) {
    return jsonError(
      500,
      "INTERNAL_ERROR",
      `Failed to look up existing API key: ${existingRes.error.message}`,
      corsHeaders,
    );
  }

  if (existingRes.data) {
    const row = existingRes.data as unknown as {
      id: string;
      requests_limit: number;
    };

    const res: ApiSuccessResponse<ProvisionResponseData> = {
      success: true,
      data: {
        id: row.id,
        api_key: null,
        requests_limit: row.requests_limit,
      },
    };

    return NextResponse.json(res, { status: 200, headers: corsHeaders });
  }

  const email = user.email;
  if (!email) {
    return jsonError(
      400,
      "BAD_REQUEST",
      "User email is required to provision an API key",
      corsHeaders,
    );
  }

  // Free plan for now (no billing yet).
  const requestsLimit = 1000;

  const apiKey = generateRawApiKey();
  const apiKeyHash = sha256Hex(apiKey);

  const insertRes = await supabaseAdmin
    .from("api_keys")
    .insert({
      key_hash: apiKeyHash,
      email: email.trim().toLowerCase(),
      user_id: user.id,
      requests_limit: requestsLimit,
    })
    .select("id,requests_limit")
    .single();

  if (insertRes.error || !insertRes.data) {
    // This is a server endpoint; safe to log details for debugging.
    console.error(
      JSON.stringify({
        level: "error",
        event: "provision_api_key_insert_failed",
        user_id: user.id,
        error_message: insertRes?.error?.message,
      }),
    );

    return jsonError(
      500,
      "INTERNAL_ERROR",
      insertRes?.error?.message
        ? `Failed to provision API key: ${insertRes.error.message}`
        : "Failed to provision API key",
      corsHeaders,
    );
  }

  const row = insertRes.data as unknown as { id: string; requests_limit: number };

  const res: ApiSuccessResponse<ProvisionResponseData> = {
    success: true,
    data: {
      id: row.id,
      api_key: apiKey,
      requests_limit: row.requests_limit,
    },
  };

  return NextResponse.json(res, { status: 200, headers: corsHeaders });
}

