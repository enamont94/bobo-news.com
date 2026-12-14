"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";

type Status = { state: "idle" | "sending" | "sent" } | { state: "error"; message: string };

const inputClass =
  "mt-1.5 w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100";
const labelClass = "block text-sm font-semibold text-neutral-900";

/**
 * Formulaire de demande d'annonce : envoyé par e-mail à l'équipe de gestion
 * (via /api/advertise-request, puis le Worker).
 */
export function AdvertiseForm({ placements, defaultPlacement }: { placements: string[]; defaultPlacement?: string }) {
  const [status, setStatus] = useState<Status>({ state: "idle" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    setStatus({ state: "sending" });
    try {
      const response = await fetch("/api/advertise-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const payload = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !payload?.ok) {
        setStatus({ state: "error", message: payload?.error ?? "Envoi impossible pour le moment. Réessayez dans un instant." });
        return;
      }
      form.reset();
      setStatus({ state: "sent" });
    } catch {
      setStatus({ state: "error", message: "Envoi impossible pour le moment. Vérifiez votre connexion et réessayez." });
    }
  }

  if (status.state === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900">
        <CheckCircle2 aria-hidden="true" className="h-7 w-7" />
        <p className="mt-3 text-lg font-semibold">Merci, votre demande est bien envoyée.</p>
        <p className="mt-1 text-sm leading-6">Notre équipe revient vers vous rapidement avec une proposition.</p>
        <button type="button" onClick={() => setStatus({ state: "idle" })} className="mt-4 text-sm font-semibold text-emerald-900 underline">
          Envoyer une autre demande
        </button>
      </div>
    );
  }

  const sending = status.state === "sending";

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 md:p-8" noValidate={false}>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}>
          Nom et prénom *
          <input name="name" required maxLength={120} autoComplete="name" className={inputClass} />
        </label>
        <label className={labelClass}>
          Entreprise ou marque
          <input name="company" maxLength={160} autoComplete="organization" className={inputClass} />
        </label>
        <label className={labelClass}>
          E-mail *
          <input name="email" type="email" required maxLength={200} autoComplete="email" className={inputClass} />
        </label>
        <label className={labelClass}>
          Téléphone
          <input name="phone" type="tel" maxLength={40} autoComplete="tel" className={inputClass} />
        </label>
        <label className={labelClass}>
          Site web
          <input name="website" type="url" maxLength={300} placeholder="https://" className={inputClass} />
        </label>
        <label className={labelClass}>
          Emplacement souhaité
          <select name="placement" defaultValue={defaultPlacement ?? ""} className={inputClass}>
            <option value="">À définir ensemble</option>
            {placements.map((title) => (
              <option key={title} value={title}>{title}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Budget indicatif
          <select name="budget" defaultValue="" className={inputClass}>
            <option value="">Non précisé</option>
            <option>Moins de 500 €</option>
            <option>500 € à 2 000 €</option>
            <option>2 000 € à 5 000 €</option>
            <option>Plus de 5 000 €</option>
          </select>
        </label>
        <label className={labelClass}>
          Période de diffusion
          <input name="period" maxLength={120} placeholder="Ex. : janvier 2027, 2 semaines" className={inputClass} />
        </label>
      </div>
      <label className={labelClass}>
        Votre projet *
        <textarea name="message" required minLength={10} maxLength={3000} rows={5} placeholder="Présentez votre marque, vos objectifs et le lien de destination." className={inputClass} />
      </label>
      {/* Champ piège pour les robots : invisible pour les lecteurs. */}
      <input type="text" name="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {status.state === "error" ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{status.message}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-2 rounded-full bg-[#0b2f8a] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          <Send aria-hidden="true" className="h-4 w-4" /> {sending ? "Envoi en cours…" : "Envoyer ma demande"}
        </button>
        <p className="text-xs text-neutral-500">* Champs obligatoires. Vos coordonnées servent uniquement à répondre à votre demande.</p>
      </div>
    </form>
  );
}
