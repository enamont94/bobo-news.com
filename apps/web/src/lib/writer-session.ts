import { timingSafeEqual } from "@/lib/admin-session";

/**
 * Session rédacteur : cookie signé HMAC-SHA256 contenant l'identité du
 * rédacteur et une date d'expiration. Vérifiable dans le proxy (Edge) et
 * dans les routes serveur. Les identifiants sont contrôlés par le Worker.
 */
export const WRITER_SESSION_COOKIE = "bobo_writer_session";
export const WRITER_SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;

export type WriterSession = { id: string; name: string; email: string; exp: number };

const encoder = new TextEncoder();

export function writerSessionSecret() {
  const base = (process.env.ADMIN_SECRET ?? process.env.ADMIN_PASSWORD)?.trim();
  return base ? `${base}:redaction` : undefined;
}

function toBase64Url(value: string) {
  return btoa(String.fromCharCode(...encoder.encode(value))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string) {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

async function sign(value: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createWriterSessionToken(writer: { id: string; name: string; email: string }, secret: string, now = Date.now()) {
  const payload = toBase64Url(JSON.stringify({ id: writer.id, name: writer.name, email: writer.email, exp: now + WRITER_SESSION_MAX_AGE_SECONDS * 1000 }));
  return `${payload}.${await sign(payload, secret)}`;
}

export async function verifyWriterSessionToken(token: string | undefined, secret: string | undefined, now = Date.now()): Promise<WriterSession | null> {
  if (!token || !secret) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !(await timingSafeEqual(signature, await sign(payload, secret)))) return null;
  try {
    const session = JSON.parse(fromBase64Url(payload)) as WriterSession;
    if (!session.id || typeof session.exp !== "number" || session.exp < now) return null;
    return session;
  } catch {
    return null;
  }
}

/** Jeton d'envoi direct navigateur → Worker (photo ou vidéo), valable 15 minutes. */
export async function createUploadToken(writerId: string, submissionId: string, kind: "image" | "video", adminSecret: string, now = Date.now()) {
  const payload = `${writerId}.${submissionId}.${kind}.${now + 15 * 60_000}`;
  const key = await crypto.subtle.importKey("raw", encoder.encode(adminSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  const base64 = btoa(String.fromCharCode(...signature)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${payload}~${base64}`;
}
