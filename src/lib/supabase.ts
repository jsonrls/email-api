import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error(
    "Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY",
  );
}

export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

export function getSupabaseRestHeaders(): HeadersInit {
  return {
    apikey: supabaseServiceRoleKey as string,
    Authorization: `Bearer ${supabaseServiceRoleKey as string}`,
    "Content-Type": "application/json",
  };
}

export function getSupabaseRestUrl(pathWithQuery: string): string {
  return `${supabaseUrl}/rest/v1/${pathWithQuery}`;
}
