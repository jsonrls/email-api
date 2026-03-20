import TerminalCommand from "@/components/TerminalCommand";

export default function RateLimitsDocPage() {
  const endpoint = `429 OVER_LIMIT
{
  "success": false,
  "error": {
    "code": "OVER_LIMIT",
    "message": "API key request limit exceeded"
  }
}`;

  return (
    <div className="space-y-4">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Rate Limits</h2>
        <p className="text-zinc-700">
          Every API key has a limit on how many requests it can make. This
          protects your service and keeps costs predictable.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">What happens</h3>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            If you have no remaining requests (usage reached the limit),
            the API returns <code>429</code> with <code>OVER_LIMIT</code>.
          </li>
          <li>
            Otherwise, the API accepts your request and records the usage.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Example rejection</h3>
        <TerminalCommand value={endpoint} />
      </section>
    </div>
  );
}

