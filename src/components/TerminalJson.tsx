import type { ReactNode } from "react";

function highlightJsonTerminal(text: string): ReactNode[] {
  const tokens =
    /(\s+)|"(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|\btrue\b|\bfalse\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:]/g;

  const out: ReactNode[] = [];
  let match: RegExpExecArray | null;

  while ((match = tokens.exec(text))) {
    const token = match[0];

    // Whitespace is captured in group 1
    if (match[1]) {
      out.push(token);
      continue;
    }

    const trimmed = token.trim();

    if (/^"(?:\\.|[^"\\])*"\s*:$/u.test(trimmed)) {
      // JSON object key, includes the trailing colon
      out.push(
        <span key={out.length} className="text-cyan-300">
          {token}
        </span>,
      );
      continue;
    }

    if (/^"(?:\\.|[^"\\])*"$/u.test(trimmed)) {
      // JSON string value
      out.push(
        <span key={out.length} className="text-emerald-300">
          {token}
        </span>,
      );
      continue;
    }

    if (trimmed === "true") {
      out.push(
        <span key={out.length} className="text-lime-300">
          {token}
        </span>,
      );
      continue;
    }

    if (trimmed === "false") {
      out.push(
        <span key={out.length} className="text-rose-300">
          {token}
        </span>,
      );
      continue;
    }

    if (trimmed === "null") {
      out.push(
        <span key={out.length} className="text-fuchsia-300">
          {token}
        </span>,
      );
      continue;
    }

    if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/u.test(trimmed)) {
      out.push(
        <span key={out.length} className="text-sky-300">
          {token}
        </span>,
      );
      continue;
    }

    // Punctuation / braces / brackets / commas / colon
    out.push(
      <span key={out.length} className="text-slate-300">
        {token}
      </span>,
    );
  }

  return out;
}

export default function TerminalJson({
  value,
}: {
  value: unknown;
}) {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  const nodes = highlightJsonTerminal(text);

  return (
    <pre className="terminal-pre overflow-x-auto rounded-xl border border-white/10 p-4 text-sm leading-relaxed">
      <code className="font-mono">{nodes}</code>
    </pre>
  );
}

