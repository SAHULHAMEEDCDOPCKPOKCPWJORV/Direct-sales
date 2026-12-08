import "server-only";
import nodemailer from "nodemailer";

export type MailProvider = "smtp" | "resend" | "none";

export interface StoredEmailSettings {
  provider: MailProvider;
  enabled?: boolean;
  status?: string;
  fromAddress?: string;
  fromName?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPass?: string;
  resendApiKey?: string;
  lastVerifiedAt?: string;
  lastError?: string;
}

export interface SanitizedEmailSettings {
  provider: MailProvider;
  configured: boolean;
  enabled: boolean;
  source: "env" | "settings" | "none";
  status: string;
  fromAddress: string;
  fromName: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  hasPassword: boolean;
  hasApiKey: boolean;
  lastVerifiedAt?: string;
  lastError?: string;
}

export interface EffectiveMailConfig {
  provider: MailProvider;
  configured: boolean;
  enabled: boolean;
  source: "env" | "settings" | "none";
  fromAddress: string;
  fromName: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  resendApiKey: string;
  lastVerifiedAt?: string;
  lastError?: string;
}

function parseBool(v: unknown, fallback: boolean): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") {
    const clean = v.trim().toLowerCase();
    if (clean === "true" || clean === "1" || clean === "yes") return true;
    if (clean === "false" || clean === "0" || clean === "no") return false;
  }
  return fallback;
}

export function resolveEffectiveMailConfig(
  stored?: Partial<StoredEmailSettings> | null
): EffectiveMailConfig {
  const envResendKey = (process.env.RESEND_API_KEY || "").trim();
  const envSmtpHost = (process.env.SMTP_HOST || "").trim();
  const envSmtpPort = Number(process.env.SMTP_PORT || 587);
  const envSmtpSecure = parseBool(process.env.SMTP_SECURE, envSmtpPort === 465);
  const envSmtpUser = (process.env.SMTP_USER || "").trim();
  const envSmtpPass = process.env.SMTP_PASS || "";
  const envFrom = (process.env.SMTP_FROM || process.env.MAIL_FROM || process.env.EMAIL_FROM || envSmtpUser || "").trim();

  const storedEnabled = stored?.enabled !== false;
  const storedProvider = stored?.provider;
  const storedSmtpHost = (stored?.smtpHost || "").trim();
  const storedSmtpPort = Number(stored?.smtpPort || 587);
  const storedSmtpSecure = parseBool(stored?.smtpSecure, storedSmtpPort === 465);
  const storedSmtpUser = (stored?.smtpUser || "").trim();
  const storedSmtpPass = stored?.smtpPass || "";
  const storedResendKey = (stored?.resendApiKey || "").trim();
  const storedFrom = (stored?.fromAddress || storedSmtpUser || envFrom || "").trim();
  const fromName = (stored?.fromName || "SWELECT CRM").trim();

  const hasStoredSmtp = storedEnabled && storedProvider === "smtp" && Boolean(storedSmtpHost);
  const hasStoredResend = storedEnabled && storedProvider === "resend" && Boolean(storedResendKey);

  if (hasStoredSmtp) {
    return {
      provider: "smtp",
      configured: true,
      enabled: true,
      source: "settings",
      fromAddress: storedFrom || storedSmtpUser,
      fromName,
      smtpHost: storedSmtpHost,
      smtpPort: Number.isFinite(storedSmtpPort) && storedSmtpPort > 0 ? storedSmtpPort : 587,
      smtpSecure: storedSmtpSecure,
      smtpUser: storedSmtpUser,
      smtpPass: storedSmtpPass,
      resendApiKey: "",
      lastVerifiedAt: stored?.lastVerifiedAt,
      lastError: stored?.lastError,
    };
  }

  if (hasStoredResend) {
    return {
      provider: "resend",
      configured: true,
      enabled: true,
      source: "settings",
      fromAddress: storedFrom,
      fromName,
      smtpHost: storedSmtpHost,
      smtpPort: Number.isFinite(storedSmtpPort) && storedSmtpPort > 0 ? storedSmtpPort : 587,
      smtpSecure: storedSmtpSecure,
      smtpUser: storedSmtpUser,
      smtpPass: "",
      resendApiKey: storedResendKey,
      lastVerifiedAt: stored?.lastVerifiedAt,
      lastError: stored?.lastError,
    };
  }

  if (storedEnabled && envSmtpHost) {
    return {
      provider: "smtp",
      configured: true,
      enabled: true,
      source: "env",
      fromAddress: envFrom || envSmtpUser,
      fromName,
      smtpHost: envSmtpHost,
      smtpPort: Number.isFinite(envSmtpPort) && envSmtpPort > 0 ? envSmtpPort : 587,
      smtpSecure: envSmtpSecure,
      smtpUser: envSmtpUser,
      smtpPass: envSmtpPass,
      resendApiKey: "",
      lastVerifiedAt: stored?.lastVerifiedAt,
      lastError: stored?.lastError,
    };
  }

  if (storedEnabled && envResendKey) {
    return {
      provider: "resend",
      configured: true,
      enabled: true,
      source: "env",
      fromAddress: envFrom,
      fromName,
      smtpHost: "",
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: "",
      smtpPass: "",
      resendApiKey: envResendKey,
      lastVerifiedAt: stored?.lastVerifiedAt,
      lastError: stored?.lastError,
    };
  }

  return {
    provider: storedProvider || "none",
    configured: false,
    enabled: storedEnabled,
    source: "none",
    fromAddress: storedFrom,
    fromName,
    smtpHost: storedSmtpHost,
    smtpPort: Number.isFinite(storedSmtpPort) && storedSmtpPort > 0 ? storedSmtpPort : 587,
    smtpSecure: storedSmtpSecure,
    smtpUser: storedSmtpUser,
    smtpPass: storedSmtpPass,
    resendApiKey: storedResendKey,
    lastVerifiedAt: stored?.lastVerifiedAt,
    lastError: stored?.lastError,
  };
}

export function sanitizeEmailSettingsForClient(
  stored?: Partial<StoredEmailSettings> | null
): SanitizedEmailSettings {
  const cfg = resolveEffectiveMailConfig(stored);
  const status = !cfg.enabled
    ? "Mail Dispatch Paused (Enable in Settings)"
    : cfg.configured
      ? cfg.provider === "smtp"
        ? `Connected via SMTP (${cfg.smtpHost}:${cfg.smtpPort})`
        : "Connected via Resend API"
      : "SMTP / Resend Not Configured (In-App Queue Active)";

  return {
    provider: cfg.provider,
    configured: cfg.configured,
    enabled: cfg.enabled,
    source: cfg.source,
    status,
    fromAddress: cfg.fromAddress,
    fromName: cfg.fromName,
    smtpHost: cfg.smtpHost,
    smtpPort: cfg.smtpPort,
    smtpSecure: cfg.smtpSecure,
    smtpUser: cfg.smtpUser,
    hasPassword: Boolean(cfg.smtpPass),
    hasApiKey: Boolean(cfg.resendApiKey),
    lastVerifiedAt: cfg.lastVerifiedAt,
    lastError: cfg.lastError,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildSwelectEmailHtml(params: {
  title: string;
  bodyText: string;
  meta?: string;
}): string {
  const paragraphs = params.bodyText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p style="margin:0 0 10px 0;color:#334155;font-size:14px;line-height:1.55;">${escapeHtml(line)}</p>`)
    .join("");

  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f4f6fa;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
    <tr>
      <td style="background:#0b1d3f;padding:18px 24px;border-bottom:3px solid #f5a524;">
        <div style="color:#f5a524;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">SWELECT Energy Systems Limited</div>
        <div style="color:#ffffff;font-size:18px;font-weight:700;margin-top:4px;">${escapeHtml(params.title)}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        ${paragraphs}
        ${params.meta ? `<div style="margin-top:16px;padding:10px 12px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;color:#64748b;font-size:12px;">${escapeHtml(params.meta)}</div>` : ""}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;color:#64748b;font-size:11px;">
        Sent from SWELECT CRM &middot; Direct Sales &amp; EPC Operations
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function createSmtpTransporter(cfg: EffectiveMailConfig) {
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSecure,
    auth: cfg.smtpUser ? { user: cfg.smtpUser, pass: cfg.smtpPass } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
}

export async function verifyMailConnection(
  stored?: Partial<StoredEmailSettings> | null
): Promise<{ ok: boolean; provider: MailProvider; status: string; error?: string }> {
  const cfg = resolveEffectiveMailConfig(stored);
  if (!cfg.configured) {
    return {
      ok: false,
      provider: cfg.provider,
      status: "Not Configured",
      error: "Configure SMTP Host/Credentials or Resend API Key before verifying.",
    };
  }

  try {
    if (cfg.provider === "smtp") {
      const transporter = createSmtpTransporter(cfg);
      await transporter.verify();
      return {
        ok: true,
        provider: "smtp",
        status: `SMTP verified (${cfg.smtpHost}:${cfg.smtpPort})`,
      };
    }

    if (cfg.provider === "resend") {
      const resp = await fetch("https://api.resend.com/domains", {
        headers: { Authorization: `Bearer ${cfg.resendApiKey}` },
      });
      if (!resp.ok) {
        const txt = await resp.text();
        return {
          ok: false,
          provider: "resend",
          status: "Resend verification failed",
          error: txt || `HTTP ${resp.status}`,
        };
      }
      return { ok: true, provider: "resend", status: "Resend API key verified" };
    }

    return { ok: false, provider: "none", status: "No provider", error: "Unsupported mail provider" };
  } catch (err) {
    return {
      ok: false,
      provider: cfg.provider,
      status: "Verification Failed",
      error: err instanceof Error ? err.message : "SMTP connection failed",
    };
  }
}

export async function sendCrmEmail(params: {
  to: string | string[];
  cc?: string | string[];
  subject: string;
  text: string;
  title?: string;
  meta?: string;
  settingsOverride?: Partial<StoredEmailSettings> | null;
}): Promise<{
  ok: boolean;
  status: string;
  provider: MailProvider;
  messageId?: string;
  error?: string;
}> {
  const cfg = resolveEffectiveMailConfig(params.settingsOverride);
  const recipients = (Array.isArray(params.to) ? params.to : [params.to])
    .map((e) => String(e || "").trim())
    .filter((e) => e.includes("@"));
  const ccList = (params.cc ? (Array.isArray(params.cc) ? params.cc : [params.cc]) : [])
    .map((e) => String(e || "").trim())
    .filter((e) => e.includes("@"));

  if (recipients.length === 0) {
    return {
      ok: false,
      status: "Skipped (No Valid Recipient Email)",
      provider: cfg.provider,
    };
  }

  if (!cfg.enabled || !cfg.configured) {
    return {
      ok: false,
      status: "Skipped (Mail Not Configured)",
      provider: cfg.provider,
    };
  }

  if (!cfg.fromAddress || !cfg.fromAddress.includes("@")) {
    return {
      ok: false,
      status: "Failed (Missing From Email Address)",
      provider: cfg.provider,
      error: "Configure a valid Sender / From Email address in Mail Settings.",
    };
  }

  const html = buildSwelectEmailHtml({
    title: params.title || params.subject,
    bodyText: params.text,
    meta: params.meta,
  });

  const fromHeader = cfg.fromName ? `"${cfg.fromName.replace(/"/g, "")}" <${cfg.fromAddress}>` : cfg.fromAddress;

  try {
    if (cfg.provider === "smtp") {
      const transporter = createSmtpTransporter(cfg);
      const info = await transporter.sendMail({
        from: fromHeader,
        to: recipients.join(", "),
        ...(ccList.length > 0 ? { cc: ccList.join(", ") } : {}),
        subject: params.subject,
        text: params.text,
        html,
      });
      return {
        ok: true,
        status: "Sent",
        provider: "smtp",
        messageId: info.messageId,
      };
    }

    if (cfg.provider === "resend") {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromHeader,
          to: recipients,
          ...(ccList.length > 0 ? { cc: ccList } : {}),
          subject: params.subject,
          text: params.text,
          html,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!resp.ok) {
        return {
          ok: false,
          status: `Failed (${json.message || `HTTP ${resp.status}`})`,
          provider: "resend",
          error: json.message || `Resend returned HTTP ${resp.status}`,
        };
      }
      return {
        ok: true,
        status: "Sent",
        provider: "resend",
        messageId: json.id,
      };
    }

    return { ok: false, status: "Skipped (Mail Not Configured)", provider: "none" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Email dispatch failed";
    return {
      ok: false,
      status: `Failed (${msg.slice(0, 120)})`,
      provider: cfg.provider,
      error: msg,
    };
  }
}
