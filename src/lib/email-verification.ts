import { validate as validateEmail } from "email-validator";
import { resolve4, resolve6, resolveMx } from "node:dns/promises";
import net from "node:net";
import tls from "node:tls";

export type VerificationStatus = "valid" | "invalid" | "risky";
export type SmtpStatus = "valid" | "invalid" | "blocked" | "unknown";
export type Confidence = "low" | "medium" | "high";

export type EmailVerificationResult = {
  email: string;
  normalized_email: string;
  status: VerificationStatus;
  score: number;
  confidence: Confidence;
  reason: string;
  domain: string;
  checks: {
    syntax: boolean;
    mx: boolean;
    disposable: boolean;
    catch_all: boolean | null;
    smtp: SmtpStatus;
  };
};

const SMTP_CHECK_DEFAULT = false;

const DISPOSABLE_DOMAINS = new Set([
  "gishpuppy.com",
  "example.com",
  "mailinator.com",
  "tempmail.com",
  "10minutemail.com",
  "guerrillamail.com",
  "yopmail.com",
  "trashmail.com",
  "discard.email",

  // additional
  "temp-mail.org",
  "getnada.com",
  "maildrop.cc",
  "fakeinbox.com",
  "sharklasers.com",
  "grr.la",
  "guerrillamailblock.com",
  "pokemail.net",
  "spamgourmet.com",
  "mintemail.com",
  "mailnesia.com",
  "moakt.com",
  "emailondeck.com",
  "throwawaymail.com",
  "tempail.com",
  "tempmailo.com",
  "mailcatch.com",
  "mailnull.com",
  "dispostable.com",
  "spam4.me",
  "bccto.me",
  "jetable.org",
  "mail-temporaire.fr",
  "temporarymail.com",
  "tempinbox.com",
  "inboxkitten.com",
  "trashmail.de",
  "wegwerfemail.de",
  "emailfake.com",
  "fakemail.net",
  "tempmailaddress.com",
  "temp-mail.io",
  "mailpoof.com",
  "dropmail.me",
  "1secmail.com",
  "1secmail.org",
  "1secmail.net",
  "1secmail.com",
  "anonaddy.com",
  "simplelogin.io",
  "33mail.com"
]);

const PROTECTED_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
];

const ROLE_BASED_LOCAL_PARTS = new Set([
  "admin",
  "administrator",
  "support",
  "contact",
  "info",
  "help",
  "sales",
  "billing",
  "abuse",
  "security",
  "postmaster",
  "webmaster",
  "noreply",
  "no-reply",
  "donotreply",
]);

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

function normalizeEmail(input: string): string {
  const trimmed = input.trim();
  const at = trimmed.lastIndexOf("@");
  if (at === -1) return trimmed;
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  return `${local}@${domain.toLowerCase()}`;
}

function isDisposableDomain(domain: string): boolean {
  const d = domain.toLowerCase();
  for (const blocked of DISPOSABLE_DOMAINS) {
    if (d === blocked) return true;
    if (d.endsWith(`.${blocked}`)) return true;
  }
  return false;
}

function isRoleBasedEmail(normalizedEmail: string): boolean {
  const at = normalizedEmail.lastIndexOf("@");
  if (at === -1) return false;
  const local = normalizedEmail.slice(0, at).toLowerCase();
  // "role+something@domain.com" is commonly used for role accounts
  const localBase = local.split("+")[0];
  return ROLE_BASED_LOCAL_PARTS.has(localBase);
}

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: NodeJS.Timeout | undefined;
  const race = new Promise<T>((_, reject) => {
    t = setTimeout(() => reject(new Error("Timeout")), ms);
  });
  try {
    return await Promise.race([p, race]);
  } finally {
    if (t) clearTimeout(t);
  }
}

async function resolveMxWithTimeout(domain: string, ms: number) {
  try {
    const mx = await withTimeout(resolveMx(domain), ms);
    return mx?.length ? mx : [];
  } catch {
    return [];
  }
}

async function resolveAWithTimeout(domain: string, ms: number) {
  try {
    const v4 = await withTimeout(resolve4(domain), ms);
    return v4 ?? [];
  } catch {
    return [];
  }
}

async function resolveAAAAWithTimeout(domain: string, ms: number) {
  try {
    const v6 = await withTimeout(resolve6(domain), ms);
    return v6 ?? [];
  } catch {
    return [];
  }
}

function scoreVerification(params: {
  syntax_valid: boolean;
  domain_exists: boolean;
  mx_found: boolean;
  disposable: boolean;
  role_based: boolean;
  catch_all: boolean | null;
  smtp_status: SmtpStatus;
  domain: string;
}): {
  score: number;
  status: VerificationStatus;
  confidence: Confidence;
  reason: string;
  checks: EmailVerificationResult["checks"];
} {
  const domainLower = params.domain.toLowerCase();
  const isProtected = PROTECTED_DOMAINS.includes(domainLower);

  const checks: EmailVerificationResult["checks"] = {
    syntax: params.syntax_valid,
    mx: params.mx_found,
    disposable: params.disposable,
    catch_all: params.catch_all,
    smtp: params.smtp_status,
  };

  const reasons: string[] = [];
  if (!params.syntax_valid) reasons.push("Invalid email syntax");
  if (!params.domain_exists) reasons.push("Domain does not exist in DNS");
  if (params.disposable) reasons.push("Disposable email");
  if (!params.mx_found) reasons.push("No MX records");
  if (params.catch_all === true) reasons.push("Catch-all domain");
  if (params.smtp_status === "blocked")
    reasons.push("SMTP blocked by provider");
  if (params.role_based) reasons.push("Role-based email");

  const primary_reason = reasons[0] ?? "Likely valid";

  const confidence: Confidence =
    !isProtected && params.smtp_status !== "unknown"
      ? "high"
      : params.mx_found
        ? "medium"
        : "low";

  // Hard failures (immediate invalid)
  if (!params.syntax_valid || !params.domain_exists || !params.mx_found) {
    return {
      score: 0,
      status: "invalid",
      confidence,
      reason: primary_reason,
      checks,
    };
  }

  if (params.disposable) {
    return {
      score: 0,
      status: "invalid",
      confidence,
      reason: primary_reason,
      checks,
    };
  }

  // Base scoring model
  let score = 0.5;

  // Positive signals
  if (params.mx_found) score += 0.2;
  if (!params.disposable) score += 0.1;

  // Negative signals
  if (params.role_based) score -= 0.1;
  if (params.catch_all === true) score -= 0.2;

  // SMTP logic
  if (!isProtected) {
    if (params.smtp_status === "valid") score += 0.2;
    if (params.smtp_status === "invalid") score -= 0.4;
  } else {
    if (params.smtp_status === "blocked") score -= 0.05;
  }

  score = clamp01(score);

  let status: VerificationStatus;
  if (score >= 0.8) status = "valid";
  else if (score >= 0.5) status = "risky";
  else status = "invalid";

  return { score, status, confidence, reason: primary_reason, checks };
}

async function smtpRcptCheck(params: {
  host: string;
  port: number;
  username?: string;
  password?: string;
  startTls?: boolean;
  fromAddress: string;
  toEmail: string;
  timeoutMs: number;
}): Promise<{ accepted: boolean }> {
  const {
    host,
    port,
    username,
    password,
    startTls,
    fromAddress,
    toEmail,
    timeoutMs,
  } = params;

  function readSmtpResponse(socket: net.Socket | tls.TLSSocket): Promise<string> {
    // SMTP responses can be multiline. We consider the response complete when
    // the last line begins with a 3-digit code followed by a space (not "-").
    return new Promise((resolve, reject) => {
      let buf = "";

      const cleanup = () => {
        try {
          socket.off("data", onData);
        } catch {
          // ignore
        }
        try {
          socket.off("timeout", onTimeout);
        } catch {
          // ignore
        }
      };

      const onData = (chunk: Buffer) => {
        buf += chunk.toString("utf8");
        const lines = buf.split(/\r\n/);
        const lastLine =
          lines[lines.length - 2] !== undefined
            ? lines[lines.length - 2]
            : lines[lines.length - 1];
        if (!lastLine) return;
        if (/^\d{3}\s/u.test(lastLine)) {
          cleanup();
          resolve(buf);
        }
      };

      const onError = (err: unknown) => {
        cleanup();
        reject(err);
      };

      const onTimeout = () => {
        cleanup();
        reject(new Error("Socket timeout"));
      };

      socket.on("data", onData);
      socket.once("error", onError);
      socket.once("timeout", onTimeout);
    });
  }

  function send(socket: net.Socket | tls.TLSSocket, line: string) {
    socket.write(`${line}\r\n`);
  }

  const useImplicitTls = port === 465;
  let socket: net.Socket | tls.TLSSocket = useImplicitTls
    ? tls.connect({
        host,
        port,
        servername: host,
        rejectUnauthorized: false,
      })
    : net.createConnection({ host, port });

  socket.setTimeout(timeoutMs);

  const close = () => {
    try {
      socket.end();
    } catch {
      // ignore
    }
  };

  try {
    // Greeting
    await withTimeout(readSmtpResponse(socket), timeoutMs);

    send(socket, `EHLO verifications.local`);
    await withTimeout(readSmtpResponse(socket), timeoutMs);

    // STARTTLS (common for Brevo on 587)
    const shouldStartTls = startTls ?? port === 587;
    if (!useImplicitTls && shouldStartTls) {
      send(socket, "STARTTLS");
      const startTlsResp = await withTimeout(
        readSmtpResponse(socket),
        timeoutMs,
      );

      // 220 indicates TLS is starting
      const startTlsOk = /^220\s/u.test(startTlsResp.trim());
      if (startTlsOk) {
        const tlsSocket = tls.connect({
          socket: socket as net.Socket,
          servername: host,
          rejectUnauthorized: false,
        });

        await withTimeout(
          new Promise<void>((resolve, reject) => {
            tlsSocket.once("secureConnect", () => resolve());
            tlsSocket.once("error", reject);
          }),
          timeoutMs,
        );

        socket = tlsSocket;
        socket.setTimeout(timeoutMs);

        // After STARTTLS, EHLO again.
        send(socket, `EHLO verifications.local`);
        await withTimeout(readSmtpResponse(socket), timeoutMs);
      }
    }

    // SMTP AUTH (LOGIN)
    if (username && password) {
      send(socket, "AUTH LOGIN");
      const authPrompt = await withTimeout(
        readSmtpResponse(socket),
        timeoutMs,
      );

      if (!/^334\s/u.test(authPrompt.trim())) {
        throw new Error("SMTP AUTH prompt not received");
      }

      send(
        socket,
        Buffer.from(username, "utf8").toString("base64").trim(),
      );
      await withTimeout(readSmtpResponse(socket), timeoutMs);

      send(
        socket,
        Buffer.from(password, "utf8").toString("base64").trim(),
      );
      const authResp = await withTimeout(readSmtpResponse(socket), timeoutMs);

      const authOk = /^235\s/u.test(authResp.trim());
      if (!authOk) {
        throw new Error("SMTP AUTH failed");
      }
    }

    // MAIL FROM
    send(socket, `MAIL FROM:<${fromAddress}>`);
    await withTimeout(readSmtpResponse(socket), timeoutMs);

    // RCPT TO
    send(socket, `RCPT TO:<${toEmail}>`);
    const rcptResp = await withTimeout(readSmtpResponse(socket), timeoutMs);

    // Accept if RCPT reply begins with a 2xx code.
    const rcptMatch = rcptResp.match(/(?:^|\r?\n)(2\d\d)\b/u);
    const accepted = rcptMatch ? true : false;

    send(socket, "QUIT");
    close();

    return { accepted };
  } catch {
    close();
    return { accepted: false };
  }
}

export async function verifyEmail(
  email: string,
): Promise<EmailVerificationResult> {
  const original = email;
  const normalized_email = normalizeEmail(email);
  const emailTrimmed = email.trim();

  if (!emailTrimmed) {
    const scored = scoreVerification({
      syntax_valid: false,
      domain_exists: false,
      mx_found: false,
      disposable: false,
      role_based: false,
      catch_all: null,
      smtp_status: "unknown",
      domain: "",
    });
    return {
      email: original,
      normalized_email,
      status: scored.status,
      score: scored.score,
      confidence: scored.confidence,
      reason: scored.reason,
      domain: "",
      checks: scored.checks,
    };
  }

  // Syntax validation (RFC 5322-like)
  const syntax_valid = validateEmail(normalized_email);
  const domain = normalized_email.split("@")[1] ?? "";

  if (!syntax_valid || !domain) {
    const scored = scoreVerification({
      syntax_valid: false,
      domain_exists: false,
      mx_found: false,
      disposable: false,
      role_based: false,
      catch_all: null,
      smtp_status: "unknown",
      domain: domain ?? "",
    });
    return {
      email: original,
      normalized_email,
      status: scored.status,
      score: scored.score,
      confidence: scored.confidence,
      reason: scored.reason,
      domain: domain ?? "",
      checks: scored.checks,
    };
  }

  // DNS checks (with timeouts)
  const dnsTimeoutMs = Number(process.env.DNS_TIMEOUT_MS ?? 2500);
  const mxRecords = await resolveMxWithTimeout(domain, dnsTimeoutMs);
  const mx_found = mxRecords.length > 0;
  const mxHosts = mxRecords.map((m) => m.exchange);

  const [aRecords, aaaaRecords] = await Promise.all([
    resolveAWithTimeout(domain, dnsTimeoutMs),
    resolveAAAAWithTimeout(domain, dnsTimeoutMs),
  ]);
  const domain_exists = aRecords.length > 0 || aaaaRecords.length > 0;

  const disposable = isDisposableDomain(domain);
  const role_based = isRoleBasedEmail(normalized_email);

  // Hard failures (ordered; immediate invalid)
  if (!domain_exists) {
    const scored = scoreVerification({
      syntax_valid,
      domain_exists,
      mx_found,
      disposable,
      role_based,
      catch_all: null,
      smtp_status: "unknown",
      domain,
    });
    return {
      email: original,
      normalized_email,
      status: scored.status,
      score: scored.score,
      confidence: scored.confidence,
      reason: scored.reason,
      domain,
      checks: scored.checks,
    };
  }

  if (!mx_found) {
    const scored = scoreVerification({
      syntax_valid,
      domain_exists,
      mx_found,
      disposable,
      role_based,
      catch_all: null,
      smtp_status: "unknown",
      domain,
    });
    return {
      email: original,
      normalized_email,
      status: scored.status,
      score: scored.score,
      confidence: scored.confidence,
      reason: scored.reason,
      domain,
      checks: scored.checks,
    };
  }

  if (disposable) {
    const scored = scoreVerification({
      syntax_valid,
      domain_exists,
      mx_found,
      disposable,
      role_based,
      catch_all: null,
      smtp_status: "unknown",
      domain,
    });
    return {
      email: original,
      normalized_email,
      status: scored.status,
      score: scored.score,
      confidence: scored.confidence,
      reason: scored.reason,
      domain,
      checks: scored.checks,
    };
  }

  let smtp_status: SmtpStatus = "unknown";
  let catch_all: boolean | null = null;

  const smtpCheckEnabled =
    (process.env.SMTP_CHECK ?? String(SMTP_CHECK_DEFAULT)).toLowerCase() ===
    "true";

  if (smtpCheckEnabled) {
    const port = Number(process.env.SMTP_PORT ?? 25);
    const smtpTimeoutMs = Number(process.env.SMTP_TIMEOUT_MS ?? 8000);
    const fromAddress =
      process.env.SMTP_FROM_ADDRESS ?? `postmaster@${domain}`;
    const hostFromEnv = process.env.SMTP_HOST;
    const username = process.env.SMTP_USER;
    const password = process.env.SMTP_PASS;
    const startTls =
      (process.env.SMTP_STARTTLS ??
        String(port === 587 ? true : false)).toLowerCase() === "true";

    const host = hostFromEnv
      ? hostFromEnv
      : mxHosts.length
        ? String(mxHosts[0]).replace(/\.$/, "")
        : domain;

    try {
      const rcpt1 = await smtpRcptCheck({
        host,
        port,
        username,
        password,
        startTls,
        fromAddress,
        toEmail: original,
        timeoutMs: smtpTimeoutMs,
      });

      const randomLocal = `catchalltest-${Math.random()
        .toString(16)
        .slice(2)}-${Date.now()}`;
      const randomEmail = `${randomLocal}@${domain}`;

      const rcpt2 = await smtpRcptCheck({
        host,
        port,
        username,
        password,
        startTls,
        fromAddress,
        toEmail: randomEmail,
        timeoutMs: smtpTimeoutMs,
      });

      const smtpAccepted = rcpt1.accepted;
      const smtpCatchAll = rcpt1.accepted && rcpt2.accepted;

      smtp_status = smtpAccepted ? "valid" : "invalid";
      catch_all = smtpCatchAll;
    } catch {
      smtp_status = "blocked";
      catch_all = null;
    }
  }

  const scored = scoreVerification({
    syntax_valid,
    domain_exists,
    mx_found,
    disposable,
    role_based,
    catch_all,
    smtp_status,
    domain,
  });

  return {
    email: original,
    normalized_email,
    status: scored.status,
    score: scored.score,
    confidence: scored.confidence,
    reason: scored.reason,
    domain,
    checks: scored.checks,
  };
}
