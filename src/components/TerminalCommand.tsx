import type { ReactNode } from "react";

function highlightCommandTerminal(text: string): ReactNode[] {
  // Tokenize into whitespace, quoted strings, flags, words, and punctuation.
  const tokens =
    /(\s+)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\B-[A-Za-z]+\b|\b[A-Za-z_][A-Za-z0-9_-]*\b|[{}[\],:()/\\]|\\|[0-9]+/g;

  const out: ReactNode[] = [];
  let match: RegExpExecArray | null;

  while ((match = tokens.exec(text))) {
    const token = match[0];

    // Whitespace
    if (/^\s+$/.test(token)) {
      out.push(token);
      continue;
    }

    // curl
    if (token === "curl") {
      out.push(
        <span key={out.length} className="text-cyan-300">
          {token}
        </span>,
      );
      continue;
    }

    // Flags like -X, -H, -d
    if (/^-[A-Za-z]+$/u.test(token)) {
      out.push(
        <span key={out.length} className="text-fuchsia-300">
          {token}
        </span>,
      );
      continue;
    }

    // HTTP method
    if (/^(GET|POST|PUT|PATCH|DELETE|OPTIONS)$/u.test(token)) {
      out.push(
        <span key={out.length} className="text-lime-300">
          {token}
        </span>,
      );
      continue;
    }

    // Quoted strings
    if (
      (token.startsWith('"') && token.endsWith('"')) ||
      (token.startsWith("'") && token.endsWith("'"))
    ) {
      // URL
      if (/^"(https?:\/\/[^"]+)"$/u.test(token)) {
        out.push(
          <span key={out.length} className="text-sky-300">
            {token}
          </span>,
        );
        continue;
      }

      // Header strings
      if (
        token.includes("Content-Type:") ||
        token.includes("x-api-key:")
      ) {
        out.push(
          <span key={out.length} className="text-amber-300">
            {token}
          </span>,
        );
        continue;
      }

      // Payload / JSON snippet
      if (token.includes("hello@example.com")) {
        out.push(
          <span key={out.length} className="text-emerald-300">
            {token}
          </span>,
        );
        continue;
      }

      out.push(
        <span key={out.length} className="text-emerald-200">
          {token}
        </span>,
      );
      continue;
    }

    // Punctuation / path
    if (/^[{}[\],:()/\\]$/u.test(token) || token === "\\") {
      out.push(
        <span key={out.length} className="text-slate-300">
          {token}
        </span>,
      );
      continue;
    }

    // YOUR_API_KEY
    if (token === "YOUR_API_KEY") {
      out.push(
        <span key={out.length} className="text-yellow-300">
          {token}
        </span>,
      );
      continue;
    }

    // default words
    out.push(
      <span key={out.length} className="text-slate-200">
        {token}
      </span>,
    );
  }

  return out;
}

export default function TerminalCommand({ value }: { value: string }) {
  const nodes = highlightCommandTerminal(value);

  return (
    <pre className="terminal-pre overflow-x-auto rounded-xl border border-white/10 p-4 text-sm leading-relaxed">
      <code className="font-mono">{nodes}</code>
    </pre>
  );
}

