import { getSupabaseRestHeaders, getSupabaseRestUrl } from "@/lib/supabase";
import { incrementUsageAndLog } from "@/lib/usage";
import type { ApiKeyRecord } from "@/types/database";

type AuthenticateAndTrackUsageParams = {
  apiKey: string;
  endpoint: string;
};

type AuthenticateAndTrackUsageResult =
  | { success: true; apiKeyId: string }
  | { success: false; status: number; code: string; message: string };

async function getApiKeyRecord(apiKey: string): Promise<ApiKeyRecord | null> {
  const query = new URLSearchParams({
    select: "id,key,requests_used,requests_limit",
    key: `eq.${apiKey}`,
    limit: "1",
  });

  const response = await fetch(getSupabaseRestUrl(`api_keys?${query.toString()}`), {
    method: "GET",
    headers: getSupabaseRestHeaders(),
  });

  if (!response.ok) {
    throw new Error("Failed to query api_keys table");
  }

  const data = (await response.json()) as ApiKeyRecord[];
  return data[0] ?? null;
}

export async function authenticateAndTrackUsage(
  params: AuthenticateAndTrackUsageParams,
): Promise<AuthenticateAndTrackUsageResult> {
  const apiKeyRecord = await getApiKeyRecord(params.apiKey);

  if (!apiKeyRecord) {
    return {
      success: false,
      status: 401,
      code: "UNAUTHORIZED",
      message: "Invalid API key",
    };
  }

  if (apiKeyRecord.requests_used >= apiKeyRecord.requests_limit) {
    return {
      success: false,
      status: 429,
      code: "OVER_LIMIT",
      message: "API key request limit exceeded",
    };
  }

  return incrementUsageAndLog({
    apiKey: apiKeyRecord,
    endpoint: params.endpoint,
  });
}
