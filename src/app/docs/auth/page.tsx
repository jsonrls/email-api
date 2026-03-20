import TerminalCommand from "@/components/TerminalCommand";

export default function AuthPage() {
  const headerExample = `x-api-key: YOUR_API_KEY`;

  const explain = `API key authentication
- Send ` + "`x-api-key`" + ` header on every request to \`/api/v1/*\`
- Your raw API key is secret (don’t expose it in frontend code)
- In the database, the API key is stored as a hash (` + "`key_hash`" + `)
- Quota/rate limiting is checked and recorded atomically with RPC`;

  const keepSecret = `Tip
If you publish the API key to the browser or a public repo,
someone else could use it and exhaust your quota.
`;

  return (
    <div className="space-y-4">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Authentication</h2>
        <p className="text-zinc-700">
          This API uses API keys passed via the <code>x-api-key</code> HTTP header.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Required header</h3>
        <TerminalCommand value={headerExample} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">How keys work</h3>
        <TerminalCommand value={explain} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Keep it secret</h3>
        <p className="text-zinc-700">
          Always treat the raw API key like a password. If you use the API from a
          browser, proxy the request through your backend instead.
        </p>
        <TerminalCommand value={keepSecret} />
      </section>
    </div>
  );
}

