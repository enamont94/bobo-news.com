/**
 * Session administrateur par mot de passe unique (ADMIN_PASSWORD), sans identifiant.
 * Le cookie contient une date d'expiration signée HMAC-SHA256 avec le mot de passe :
 * changer ADMIN_PASSWORD déconnecte toutes les sessions. Compatible proxy (Edge) et Node.
 */
export const ADMIN_SESSION_COOKIE = "bobo_admin_session";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const encoder = new TextEncoder();

async function sign(value: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createAdminSessionToken(secret: string, now = Date.now()) {
  const expiresAt = String(now + ADMIN_SESSION_MAX_AGE_SECONDS * 1000);
  return `${expiresAt}.${await sign(expiresAt, secret)}`;
}

export async function verifyAdminSessionToken(token: string | undefined, secret: string, now = Date.now()) {
  if (!token) return false;
  const [expiresAt, signature] = token.split(".");
  if (!expiresAt || !signature || !/^\d+$/.test(expiresAt) || Number(expiresAt) < now) return false;
  return timingSafeEqual(signature, await sign(expiresAt, secret));
}

/** Comparaison en temps constant (évite de deviner le secret à la durée de réponse). */
export async function timingSafeEqual(a: string, b: string) {
  const [hashA, hashB] = await Promise.all([crypto.subtle.digest("SHA-256", encoder.encode(a)), crypto.subtle.digest("SHA-256", encoder.encode(b))]);
  const x = new Uint8Array(hashA);
  const y = new Uint8Array(hashB);
  let difference = 0;
  for (let i = 0; i < x.length; i += 1) difference |= x[i] ^ y[i];
  return difference === 0;
}

/** N'autorise que les redirections internes vers l'administration. */
export function safeAdminRedirect(target: string | null | undefined) {
  return target && /^\/admin(?:[/?#]|$)/.test(target) && !target.startsWith("//") ? target : "/admin";
}
