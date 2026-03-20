import TerminalCommand from "@/components/TerminalCommand";

export default function DataModelDocPage() {
  const schemaSummary = `Supabase tables
1) api_keys
   - Stores API keys as SHA-256 hashes (key_hash)
   - tracks requests_used / requests_limit

2) usage_logs
   - append-only log of API usage by endpoint

3) verifications
   - stores the verification result + checks + score

RPC functions
- check_api_key_quota(p_api_key_hash)
- consume_api_key_and_persist_verification(p_api_key_hash, p_endpoint, p_usage_status, p_verification)`;

  return (
    <div className="space-y-4">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Data Model</h2>
        <p className="text-zinc-700">
          The API stores information in Supabase. This is what allows the service
          to (1) recognize which customer is calling and (2) track how much they use.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">What gets stored</h3>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            <strong>API keys</strong>: we store a hash of the key, not the key itself.
          </li>
          <li>
            <strong>Usage logs</strong>: each request increments usage and writes a log row.
          </li>
          <li>
            <strong>Verification results</strong>: the score + checks are stored for analysis.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <TerminalCommand value={schemaSummary} />
      </section>
    </div>
  );
}

