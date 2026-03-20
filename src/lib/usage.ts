import { getSupabaseRestHeaders, getSupabaseRestUrl } from "@/lib/supabase";
import type { ApiKeyRecord } from "@/types/database";

type ApiKeyUsageUpdateResult =
  | { success: true; apiKeyId: string }
  | { success: false; status: number; code: string; message: string };

export async function incrementUsageAndLog(params: {
  apiKey: ApiKeyRecord;
  endpoint: string;
}): Promise<ApiKeyUsageUpdateResult> {
  const { apiKey, endpoint } = params;
  const nextUsage = apiKey.requests_used + 1;

  const updateQuery = new URLSearchParams({
    id: `eq.${apiKey.id}`,
  });

  const updateResponse = await fetch(
    getSupabaseRestUrl(`api_keys?${updateQuery.toString()}`),
    {
      method: "PATCH",
      headers: {
        ...getSupabaseRestHeaders(),
        Prefer: "return=representation",
      },
      body: JSON.stringify({ requests_used: nextUsage }),
    },
  );

  if (!updateResponse.ok) {
    return {
      success: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Failed to update API key usage",
    };
  }

  const logResponse = await fetch(getSupabaseRestUrl("usage_logs"), {
    method: "POST",
    headers: getSupabaseRestHeaders(),
    body: JSON.stringify({
      api_key_id: apiKey.id,
      endpoint,
    }),
  });

  if (!logResponse.ok) {
    return {
      success: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Failed to create usage log",
    };
  }

  return { success: true, apiKeyId: apiKey.id };
}
