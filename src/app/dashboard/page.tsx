"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-browser";

type ProvisionApiKeyResponse =
  | {
      success: true;
      data: {
        id: string;
        api_key: string | null;
        requests_limit: number;
      };
    }
  | {
      success: false;
      error: { code: string; message: string };
    };

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [apiKey, setApiKey] = useState<string | null>(null);
  const [apiKeyMeta, setApiKeyMeta] = useState<{
    id: string;
    requests_limit: number;
  } | null>(null);

  const verifyEmailExample = useMemo(() => {
    const endpoint = "https://your-domain.com/api/v1/verify-email";
    return `curl -X POST "${endpoint}" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${apiKey ?? "YOUR_API_KEY"}" \\
  -d '{"email":"hello@example.com"}'`;
  }, [apiKey]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        setLoading(true);
        setErrorMessage(null);

        const supabaseClient = getSupabaseClient();
        const sessionRes = await supabaseClient.auth.getSession();
        const session = sessionRes.data.session;

        if (!session) {
          router.push("/login");
          return;
        }

        const res = await fetch("/api/v1/account/provision-api-key", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const json = (await res.json()) as ProvisionApiKeyResponse;

        if (json.success === true) {
          setApiKeyMeta({
            id: json.data.id,
            requests_limit: json.data.requests_limit,
          });

          if (json.data.api_key) setApiKey(json.data.api_key);
        } else {
          setErrorMessage(json.error.message);
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load dashboard.",
        );
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function onCopy(text: string) {
    await navigator.clipboard.writeText(text);
  }

  async function onSignOut() {
    const supabaseClient = getSupabaseClient();
    await supabaseClient.auth.signOut();
    router.push("/login");
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 sm:px-10">
      <div className="flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Dashboard</h1>
            <p className="text-sm text-zinc-700">
              Your API key is provisioned automatically after login.
            </p>
          </div>
          <button
            onClick={() => void onSignOut()}
            className="rounded-full border border-black/10 px-4 py-2 text-sm hover:bg-black/5"
          >
            Sign out
          </button>
        </div>

        {errorMessage ? (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {loading ? <p className="text-sm text-zinc-700">Loading...</p> : null}

        {apiKeyMeta ? (
          <div className="rounded-xl border border-black/10 p-5 space-y-3">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-zinc-800">API Key</p>
              {apiKey ? (
                <div className="flex flex-col gap-2">
                  <code className="rounded-lg bg-zinc-100 p-3 text-sm break-all">
                    {apiKey}
                  </code>
                  <div className="flex gap-2">
                    <button
                      onClick={() => void onCopy(apiKey)}
                      className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white hover:bg-black/90"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="text-xs text-zinc-500">
                    This raw key is shown once. Store it securely.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-zinc-700">
                  API key already provisioned. You will not see the raw key again.
                </p>
              )}
            </div>

            <div className="text-xs text-zinc-500">
              api_key_id: <code>{apiKeyMeta.id}</code>
              <br />
              requests_limit: <code>{apiKeyMeta.requests_limit}</code>
            </div>

            <div className="space-y-2 pt-2">
              <p className="text-sm font-medium text-zinc-800">Try the endpoint</p>
              <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-3 text-sm text-zinc-700">
                <code>{verifyEmailExample}</code>
              </pre>
            </div>
          </div>
        ) : null}

        <div className="text-xs text-zinc-500">
          If you do not have Supabase email confirmation enabled, you may be
          provisioned immediately on first login. Otherwise, confirm your email
          then log in.
        </div>
      </div>
    </main>
  );
}

