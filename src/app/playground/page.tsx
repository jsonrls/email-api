"use client";

import { useMemo, useState, type FormEvent } from "react";
import TerminalJson from "@/components/TerminalJson";

type ApiResponse =
  | { success: true; data: unknown }
  | { success: false; error: { code: string; message: string } };

export default function PlaygroundPage() {
  const [apiKey, setApiKey] = useState("");
  const [email, setEmail] = useState("hello@example.com");
  const [status, setStatus] = useState<number | null>(null);
  const [response, setResponse] = useState<ApiResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const canSubmit = useMemo(() => apiKey.trim().length > 0 && email.trim(), [
    apiKey,
    email,
  ]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;

    setIsLoading(true);
    setStatus(null);
    setResponse(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/v1/verify-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey.trim(),
        },
        body: JSON.stringify({ email: email.trim() }),
      });

      setStatus(res.status);

      const json = (await res.json()) as ApiResponse;
      setResponse(json);

      if (!res.ok && !("success" in json)) {
        setErrorMessage("Request failed, but response was not parseable.");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Request failed. Try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 sm:px-10">
      <main className="flex flex-col gap-8">
        <section className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight">API Playground</h1>
          <p className="text-zinc-700">
            Test <code>POST /api/v1/verify-email</code> with your API key.
            Results are shown below.
          </p>
        </section>

        <section className="rounded-xl border border-black/10 p-5">
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-zinc-800">
                x-api-key
              </span>
              <input
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="paste your API key"
                className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-black outline-none focus:border-black/30"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-zinc-800">
                email
              </span>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hello@example.com"
                className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-black outline-none focus:border-black/30"
              />
            </label>

            <button
              type="submit"
              disabled={!canSubmit || isLoading}
              className="mt-1 inline-flex h-10 w-fit items-center justify-center rounded-full bg-black px-5 text-sm font-medium text-white transition-colors hover:bg-black/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? "Verifying..." : "Verify Email"}
            </button>
          </form>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Result</h2>

          {status !== null ? (
            <p className="text-sm text-zinc-700">
              HTTP status: <code>{status}</code>
            </p>
          ) : null}

          {errorMessage ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700">
              {errorMessage}
            </div>
          ) : null}

          {response ? (
            <TerminalJson value={response} />
          ) : (
            <pre className="overflow-x-auto rounded-xl border border-black/10 bg-zinc-100 p-4 text-sm leading-relaxed text-zinc-500">
              <code>Submit the form to see the JSON response.</code>
            </pre>
          )}
        </section>
      </main>
    </div>
  );
}

