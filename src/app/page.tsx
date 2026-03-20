import TerminalJson from "@/components/TerminalJson";
import TerminalCommand from "@/components/TerminalCommand";

export default function Home() {
  const requestExample = `curl -X POST "https://your-domain.com/api/v1/verify-email" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_API_KEY" \\
  -d '{"email":"hello@example.com"}'`;

  const endpointExample = `POST /api/v1/verify-email
  -H "Content-Type: application/json"
  -H "x-api-key: YOUR_API_KEY"`;

  const responseExample = `{
  "success": true,
  "data": {
    "email": "hello@example.com",
    "normalized_email": "hello@example.com",
    "status": "risky",
    "score": 0.75,
    "confidence": "medium",
    "reason": "SMTP blocked by provider",
    "domain": "gmail.com",
    "checks": {
      "syntax": true,
      "mx": true,
      "disposable": false,
      "catch_all": null,
      "smtp": "blocked"
    }
  }
}`;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-12 sm:px-10">
      <main className="flex flex-col gap-10">
        <section className="space-y-4">
          <p className="inline-block rounded-full border border-black/10 px-3 py-1 text-xs font-medium uppercase tracking-wide">
            API Product
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Email Verification API
          </h1>
          <p className="max-w-2xl text-base text-zinc-700">
            Validate emails through one endpoint. Authenticate requests with an
            API key in the <code>x-api-key</code> header and get structured
            verification results.
          </p>
          <p className="max-w-2xl text-sm text-zinc-700">
            Prefer trying it in the browser? Use the{" "}
            <a
              className="font-medium text-black underline underline-offset-4"
              href="/playground"
            >
              playground
            </a>
            .
          </p>
          <p className="max-w-2xl text-sm text-zinc-700">
            Read the docs at{" "}
            <a
              className="font-medium text-black underline underline-offset-4"
              href="/docs/get-started"
            >
              /docs
            </a>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Endpoint</h2>
          <TerminalCommand value={endpointExample} />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Example Request</h2>
          <TerminalCommand value={requestExample} />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Example Response</h2>
          <TerminalJson value={responseExample} />
        </section>
      </main>
    </div>
  );
}
