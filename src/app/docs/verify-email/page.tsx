import TerminalCommand from "@/components/TerminalCommand";
import TerminalJson from "@/components/TerminalJson";

export default function VerifyEmailDocPage() {
  const endpoint = `POST /api/v1/verify-email`;
  const requestBody = `{
  "email": "hello@example.com"
}`;

  const curlSnippet = `curl -X POST "https://your-domain.com/api/v1/verify-email" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_API_KEY" \\
  -d '{"email":"hello@example.com"}'`;

  const responseShape = `{
  "success": true,
  "data": {
    "email": "...",
    "normalized_email": "...",
    "status": "valid | risky | invalid",
    "score": 0.0,
    "confidence": "low | medium | high",
    "reason": "...",
    "domain": "...",
    "checks": {
      "syntax": true,
      "mx": true,
      "disposable": false,
      "catch_all": null,
      "smtp": "unknown | valid | invalid | blocked"
    }
  }
}`;

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Verify Email Endpoint</h2>
        <p className="text-zinc-700">
          Send an email address to this endpoint. The API will check whether the
          email <em>looks correct</em>, whether the domain can receive mail, and (optionally)
          try an SMTP-level signal to improve confidence.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Endpoint</h3>
        <TerminalCommand value={endpoint} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Request</h3>
        <p className="text-zinc-700">
          Headers:
        </p>
        <TerminalCommand value={`Content-Type: application/json\nx-api-key: YOUR_API_KEY`} />
        <p className="text-zinc-700">
          Body:
        </p>
        <TerminalJson value={requestBody} />
        <TerminalCommand value={curlSnippet} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Success response</h3>
        <p className="text-zinc-700">
          You always get <code>status</code>, <code>score</code>, and a
          <code>reason</code>. The <code>checks</code> object tells you what was
          detected.
        </p>
        <TerminalJson value={responseShape} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Understanding “status”</h3>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            <code>invalid</code>: definitely not acceptable (format or DNS indicates an issue)
          </li>
          <li>
            <code>risky</code>: could be deliverable, but confidence is lower
          </li>
          <li>
            <code>valid</code>: strongest confidence based on checks
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">What the checks mean</h3>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            <code>syntax</code>: the email is shaped correctly
          </li>
          <li>
            <code>mx</code>: the domain has mail servers configured (DNS MX)
          </li>
          <li>
            <code>disposable</code>: the domain is known to be temporary/throwaway
          </li>
          <li>
            <code>catch_all</code>: indicates domains that may accept many recipients (optional)
          </li>
          <li>
            <code>smtp</code>: SMTP-based signal (optional and best-effort)
          </li>
        </ul>
        <p className="text-zinc-700">
          For large providers (like Gmail/Outlook/Yahoo), some SMTP probing attempts may be blocked.
          In those cases, the API uses the DNS signals and other checks so you don’t incorrectly
          reject real user emails.
        </p>
      </section>
    </div>
  );
}

