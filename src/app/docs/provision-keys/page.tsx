import TerminalCommand from "@/components/TerminalCommand";
import TerminalJson from "@/components/TerminalJson";

export default function ProvisionKeysDocPage() {
  const endpoint = `POST /api/v1/admin/api-keys`;

  const curlSnippet = `curl -X POST "https://your-domain.com/api/v1/admin/api-keys" \\
  -H "Content-Type: application/json" \\
  -H "x-admin-api-key: YOUR_ADMIN_API_KEY" \\
  -d '{"email":"customer@example.com","requests_limit":1000}'`;

  const requestBody = `{
  "email": "customer@example.com",
  "requests_limit": 1000
}`;

  const responseShape = `{
  "success": true,
  "data": {
    "id": "uuid",
    "api_key": "RAW_KEY_RETURNED_ONCE",
    "email": "customer@example.com",
    "requests_limit": 1000
  }
}`;

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Provision API Keys (Admin)</h2>
        <p className="text-zinc-700">
          This endpoint lets you create per-customer API keys on your hosted service.
          It is protected by a secret <code>x-admin-api-key</code> header.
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
        <TerminalCommand value={`Content-Type: application/json\nx-admin-api-key: YOUR_ADMIN_API_KEY`} />
        <p className="text-zinc-700">
          Body:
        </p>
        <TerminalJson value={requestBody} />
        <TerminalCommand value={curlSnippet} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Response</h3>
        <p className="text-zinc-700">
          The raw <code>api_key</code> is returned once; treat it like a password.
          Store it securely and give it to your customer.
        </p>
        <TerminalJson value={responseShape} />
      </section>
    </div>
  );
}

