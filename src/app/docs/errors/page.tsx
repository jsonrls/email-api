import TerminalJson from "@/components/TerminalJson";

export default function ErrorsDocPage() {
  const shape = `{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid API key"
  }
}`;

  return (
    <div className="space-y-4">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Errors</h2>
        <p className="text-zinc-700">
          If something goes wrong, the API returns JSON in a consistent shape:
        </p>
        <TerminalJson value={shape} />
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Common error codes</h3>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            <code>UNAUTHORIZED</code> (401): Missing or invalid API key
          </li>
          <li>
            <code>OVER_LIMIT</code> (429): API key usage limit exceeded
          </li>
          <li>
            <code>BAD_REQUEST</code> (400): Invalid JSON body or missing `email`
          </li>
          <li>
            <code>TIMEOUT</code> (504): Verification timed out
          </li>
          <li>
            <code>INTERNAL_ERROR</code> (500): Unexpected server error
          </li>
          <li>
            <code>PAYLOAD_TOO_LARGE</code> (413): Request body too large
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">What you should do</h3>
        <ul className="list-disc pl-6 text-zinc-700">
          <li>
            For <code>UNAUTHORIZED</code>, double-check that you’re sending the correct <code>x-api-key</code>.
          </li>
          <li>
            For <code>OVER_LIMIT</code>, wait for a new billing window or request a higher limit.
          </li>
          <li>
            For <code>BAD_REQUEST</code>, confirm your request body includes <code>{"{\"email\":\"...\"}"}</code>.
          </li>
          <li>
            For <code>TIMEOUT</code> or <code>INTERNAL_ERROR</code>, retry later (and consider lowering concurrency).
          </li>
        </ul>
      </section>
    </div>
  );
}

