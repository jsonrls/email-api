import Link from "next/link";
import TerminalCommand from "@/components/TerminalCommand";
import TerminalJson from "@/components/TerminalJson";

export default function GetStartedPage() {
  const envSnippet = `# Supabase (server-side via service role)
NEXT_PUBLIC_SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...

# API verification tuning
SMTP_CHECK=false  # set to "true" if you want optional SMTP checks
DNS_TIMEOUT_MS=2500

# CORS (optional, for browser testing)
CORS_ORIGIN=*
MAX_REQUEST_BYTES=65536
VERIFICATION_TIMEOUT_MS=12000`;

  const insertKeySql = `-- After running migrations, insert a key hash
insert into public.api_keys (key_hash, email, requests_limit)
values (
  encode(digest('PASTE_RAW_API_KEY', 'sha256'), 'hex'),
  'you@example.com',
  1000
);`;

  const provisionKeyCurl = `curl -X POST "https://your-domain.com/api/v1/admin/api-keys" \\
  -H "Content-Type: application/json" \\
  -H "x-admin-api-key: YOUR_ADMIN_API_KEY" \\
  -d '{"email":"you@example.com","requests_limit":1000}'`;

  const curlSnippet = `curl -X POST "https://your-domain.com/api/v1/verify-email" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_API_KEY" \\
  -d '{"email":"hello@example.com"}'`;

  const successExample = `{
  "success": true,
  "data": {
    "email": "hello@example.com",
    "normalized_email": "hello@example.com",
    "status": "risky",
    "score": 0.75,
    "confidence": "medium",
    "reason": "Likely valid",
    "domain": "example.com",
    "checks": {
      "syntax": true,
      "mx": true,
      "disposable": false,
      "catch_all": null,
      "smtp": "unknown"
    }
  }
}`;

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Get Started</h2>
        <p className="text-zinc-700">
          This guide walks you through setting up the database and calling the
          API. Even if you’re not a developer, you should be able to follow
          the steps in order.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">1) Run Supabase migrations</h3>
        <p className="text-zinc-700">
          In Supabase, open the SQL editor and run the migrations. These create
          the tables and the RPC functions your API uses.
        </p>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            `supabase/migrations/001_init.sql` (creates tables)
          </li>
          <li>
            `supabase/migrations/002_upgrade_keyhash_rpc_verifications.sql` (adds key_hash + RPC + verifications)
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">2) Configure environment variables</h3>
        <p className="text-zinc-700">
          Next.js reads these values from your <code>.env</code>. In production,
          set them in your Vercel project settings.
        </p>
        <TerminalCommand value={envSnippet} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">3) Create an API key</h3>
        <p className="text-zinc-700">
          API keys are stored securely as a hash (<code>key_hash</code>). You
          generate a raw token once, then store only its hash in the database.
        </p>
        <p className="text-zinc-700">
          Option A: insert a key hash manually via SQL.
        </p>
        <TerminalCommand value={insertKeySql} />
        <p className="text-zinc-700">
          Option B: provision keys via the admin endpoint (recommended for
          paid customers).
        </p>
        <TerminalCommand value={provisionKeyCurl} />
        <p className="text-zinc-700">
          Keep the raw token safe. When you call the API, send the raw token in
          the <code>x-api-key</code> header.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">4) Test locally</h3>
        <p className="text-zinc-700">
          Start your app and call the endpoint. You can use the built-in{" "}
          <Link
            className="font-medium underline underline-offset-4"
            href="/playground"
          >
            playground
          </Link>{" "}
          UI, or run the curl command.
        </p>
        <TerminalCommand value={curlSnippet} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">What you’ll receive</h3>
        <p className="text-zinc-700">
          The API returns a structured response that includes both a label
          (<code>status</code>) and details (<code>reason</code> and <code>checks</code>).
        </p>
        <TerminalJson value={successExample} />
      </section>
    </div>
  );
}

