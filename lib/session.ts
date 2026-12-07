// Signed session cookie (HMAC-SHA256 via Web Crypto, works in proxy + server).
export const SESSION_COOKIE = "sbpms_session";

export type Session = {
  email: string;
  name: string;
  exp: number;
  mode: "supabase" | "preview";
  userId?: string;
  roleCode?: string;
};

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV === "production") {
    throw new Error("AUTH_SECRET must be set (at least 16 characters).");
  }
  return "dev-only-insecure-secret-change-me";
}

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return b64url(new Uint8Array(sig));
}

export async function signSession(s: Session): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(s)));
  return `${body}.${await hmac(body)}`;
}

export async function verifySession(
  token: string | undefined | null
): Promise<Session | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = await hmac(body);
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const s = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Session;
    if (!s.email || s.exp < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

export function isLocalPreview(): boolean {
  const hasSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    (Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) ||
      (Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) && Boolean(process.env.APP_DB_SECRET)));
  return (
    !hasSupabase &&
    process.env.LOCAL_PREVIEW_MODE === "true" &&
    process.env.VERCEL !== "1"
  );
}

export function isDemoAuth(): boolean {
  return false;
}
