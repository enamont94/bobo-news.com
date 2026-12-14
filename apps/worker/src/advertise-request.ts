/**
 * Formulaire « Annoncer sur Bobo News » (page /publicite).
 * Chaque demande est conservée en base puis envoyée par e-mail (API Resend)
 * à l'adresse de gestion. La demande reste enregistrée même si l'envoi échoue.
 */

export const ADVERTISE_REQUEST_EMAIL_TO = "bobonews.gestion@gmail.com";
const HOURLY_LIMIT = 5;

export type AdvertiseEnv = {
  DB: D1Database;
  RESEND_API_KEY?: string;
  ALERT_EMAIL_FROM?: string;
  ADVERTISE_EMAIL_TO?: string;
};

type Context = { request: Request; env: AdvertiseEnv; url: URL; params: Record<string, string> };

export type AdvertiseRequest = {
  name: string;
  company: string;
  email: string;
  phone: string;
  website: string;
  placement: string;
  budget: string;
  period: string;
  message: string;
};

const LIMITS: Record<keyof AdvertiseRequest, number> = {
  name: 120, company: 160, email: 200, phone: 40, website: 300, placement: 160, budget: 80, period: 120, message: 3000,
};

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

/** Nettoie et valide les champs envoyés par le formulaire. */
export function parseAdvertiseRequest(body: unknown): { ok: true; value: AdvertiseRequest } | { ok: false; error: string } {
  const source = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const value = {} as AdvertiseRequest;
  for (const key of Object.keys(LIMITS) as Array<keyof AdvertiseRequest>) {
    const raw = typeof source[key] === "string" ? (source[key] as string) : "";
    const cleaned = key === "message" ? raw.replace(/\r\n/g, "\n").trim() : raw.replace(/\s+/g, " ").trim();
    value[key] = cleaned.slice(0, LIMITS[key]);
  }
  if (!value.name) return { ok: false, error: "Indiquez votre nom." };
  if (!value.email || !EMAIL_RE.test(value.email)) return { ok: false, error: "Indiquez une adresse e-mail valide." };
  if (!value.message || value.message.length < 10) return { ok: false, error: "Décrivez votre projet en quelques mots." };
  return { ok: true, value };
}

export function buildAdvertiseEmail(request: AdvertiseRequest) {
  const lines: Array<[string, string]> = [
    ["Nom", request.name],
    ["Entreprise / marque", request.company],
    ["E-mail", request.email],
    ["Téléphone", request.phone],
    ["Site web", request.website],
    ["Emplacement souhaité", request.placement],
    ["Budget", request.budget],
    ["Période", request.period],
  ];
  const subject = `Demande publicité Bobo News — ${request.company || request.name}`;
  const text = [
    "Nouvelle demande reçue depuis le formulaire « Annoncer sur Bobo News ».",
    "",
    ...lines.map(([label, val]) => `${label} : ${val || "—"}`),
    "",
    "Message :",
    request.message,
  ].join("\n");
  return { subject, text };
}

export async function advertiseRequestHandler({ request, env }: Context): Promise<Response> {
  const body = await request.json().catch(() => null);
  // Champ piège invisible : rempli uniquement par les robots.
  if (body && typeof body === "object" && typeof (body as Record<string, unknown>).hp === "string" && (body as Record<string, string>).hp.trim()) {
    return json({ ok: true });
  }
  const parsed = parseAdvertiseRequest(body);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
  const data = parsed.value;

  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnu";
  const visitor = await sha256Hex(`${ip}:${new Date().toISOString().slice(0, 13)}`);

  let id: number | null = null;
  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS advertise_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT, visitor TEXT NOT NULL, name TEXT NOT NULL, company TEXT, email TEXT NOT NULL,
      phone TEXT, website TEXT, placement TEXT, budget TEXT, period TEXT, message TEXT NOT NULL,
      email_status TEXT NOT NULL DEFAULT 'pending', email_error TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM advertise_requests WHERE visitor = ?").bind(visitor).first<{ n: number }>();
    if ((recent?.n ?? 0) >= HOURLY_LIMIT) return json({ ok: false, error: "Trop de demandes envoyées. Réessayez dans un moment." }, 429);
    const row = await env.DB.prepare(
      "INSERT INTO advertise_requests (visitor, name, company, email, phone, website, placement, budget, period, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
    ).bind(visitor, data.name, data.company, data.email, data.phone, data.website, data.placement, data.budget, data.period, data.message).first<{ id: number }>();
    id = row?.id ?? null;
  } catch { /* base indisponible : on tente quand même l'envoi */ }

  const sent = await sendAdvertiseEmail(env, data);
  if (id !== null) {
    await env.DB.prepare("UPDATE advertise_requests SET email_status = ?, email_error = ? WHERE id = ?")
      .bind(sent.ok ? "sent" : "failed", sent.ok ? null : sent.error, id).run().catch(() => undefined);
  }
  if (!sent.ok) {
    return json({ ok: false, error: "Votre demande n'a pas pu être envoyée. Écrivez-nous directement à " + ADVERTISE_REQUEST_EMAIL_TO + "." }, 502);
  }
  return json({ ok: true });
}

export async function sendAdvertiseEmail(env: AdvertiseEnv, data: AdvertiseRequest, fetcher: typeof fetch = fetch): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!env.RESEND_API_KEY) return { ok: false, error: "RESEND_API_KEY absent" };
  const { subject, text } = buildAdvertiseEmail(data);
  try {
    const response = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: env.ALERT_EMAIL_FROM ?? "Bobo News <alertes@bobo-news.com>",
        to: [env.ADVERTISE_EMAIL_TO || ADVERTISE_REQUEST_EMAIL_TO],
        reply_to: data.email,
        subject,
        text,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    return response.ok ? { ok: true } : { ok: false, error: `HTTP ${response.status}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

async function sha256Hex(input: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
