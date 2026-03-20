import Link from "next/link";

export default function DocsOverviewPage() {
  return (
    <div className="space-y-4">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Email Verification API</h2>
        <p className="text-zinc-700">
          This API helps you decide whether an email address is likely to be
          deliverable. Instead of only returning “yes/no”, it returns a
          explainable result and a score you can use for product logic (for
          example: signup approval, fraud prevention, and email hygiene).
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">How it works (simple)</h3>
        <p className="text-zinc-700">
          You send an email address to one endpoint. The API then performs a
          set of checks (format, DNS, and optionally SMTP) and returns:
        </p>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            <strong>Status</strong>: <code>valid</code>, <code>risky</code>, or <code>invalid</code>
          </li>
          <li>
            <strong>Score</strong>: a number from 0 to 1 that reflects confidence
          </li>
          <li>
            <strong>Reason</strong> and <strong>checks</strong>: what the API observed
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">What you need to start</h3>
        <p className="text-zinc-700">
          To use the API, you only need:
        </p>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            A Supabase-backed account of API keys (one raw key per client)
          </li>
          <li>
            The endpoint URL: <code>POST /api/v1/verify-email</code>
          </li>
          <li>
            Send your key in the <code>x-api-key</code> header (keep it secret)
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Recommended path</h3>
        <p className="text-zinc-700">
          Start with the{" "}
          <Link
            className="font-medium underline underline-offset-4"
            href="/docs/get-started"
          >
            Get Started
          </Link>{" "}
          guide, then come back for the endpoint and examples.
        </p>
      </section>
    </div>
  );
}

