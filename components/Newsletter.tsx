"use client";

import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { FormEvent, useState } from "react";

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatus("error");
      setMessage("Entrez une adresse email valide.");
      return;
    }
    setStatus("loading");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const payload = (await res.json()) as { message?: string };
      if (!res.ok) throw new Error(payload.message ?? "Inscription impossible.");
      setStatus("success");
      setMessage(payload.message ?? "Inscription confirmée. À demain matin !");
      setEmail("");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Inscription impossible pour le moment.");
    }
  }

  return (
    <motion.section
      id="newsletter"
      className="relative overflow-hidden rounded-2xl bg-[#0B1220] px-8 py-14 text-white md:px-12"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      aria-labelledby="newsletter-heading"
    >
      {/* Decorative glows */}
      <div className="pointer-events-none absolute -top-32 -left-32 h-72 w-72 rounded-full bg-[#2563EB]/20 blur-[80px]" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-56 w-56 rounded-full bg-[#7C3AED]/15 blur-[80px]" />

      {/* Grid dots overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.18) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.18) 1px,transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative grid gap-10 lg:grid-cols-[1fr_400px] lg:items-center">
        {/* Copy */}
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1.5">
            <Sparkles size={13} className="text-[#93C5FD]" />
            <span className="text-[11px] font-[800] uppercase tracking-[0.2em] text-[#93C5FD]">
              Brief matinal
            </span>
          </div>
          <h2
            id="newsletter-heading"
            className="text-[clamp(32px,4.5vw,54px)] font-[800] leading-[1.02] text-white"
          >
            L'info essentielle<br className="hidden sm:block" /> avant qu'elle devienne évidente.
          </h2>
          <p className="mt-4 max-w-lg text-[16px] leading-7 text-white/55">
            Un brief matinal concis, sourcé, supervisé et pensé pour les lecteurs qui décident vite. Sans bruit.
          </p>

          {/* Stats */}
          <div className="mt-7 flex flex-wrap gap-6">
            {[
              ["12 000+", "abonnés"],
              ["5 min", "de lecture"],
              ["6h00", "chaque matin"],
            ].map(([num, label]) => (
              <div key={label}>
                <div className="text-[22px] font-[800] text-white">{num}</div>
                <div className="text-[12px] font-[500] text-white/40">{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          <label className="sr-only" htmlFor="nl-email">Adresse email</label>
          <input
            id="nl-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status !== "idle") { setStatus("idle"); setMessage(""); }
            }}
            placeholder="prenom@entreprise.com"
            disabled={status === "loading" || status === "success"}
            aria-invalid={status === "error"}
            aria-describedby="nl-msg"
            className="h-[52px] w-full rounded-xl border border-white/15 bg-white/8 px-5 text-[15px] text-white placeholder:text-white/35 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 disabled:cursor-not-allowed disabled:opacity-55"
          />
          <motion.button
            type="submit"
            aria-busy={status === "loading"}
            disabled={status === "loading" || status === "success"}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="group flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-[14px] font-[700] text-white transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {status === "loading"
              ? "Inscription…"
              : status === "success"
                ? "✓ Confirmé"
                : (
                  <>
                    Recevoir le brief
                    <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
          </motion.button>

          {message && (
            <p
              id="nl-msg"
              role={status === "error" ? "alert" : "status"}
              className={`text-[13px] font-[500] ${status === "error" ? "text-red-400" : "text-emerald-400"}`}
            >
              {message}
            </p>
          )}

          <p className="text-[12px] text-white/30">
            Désinscription en un clic. Aucun spam.
          </p>
        </form>
      </div>
    </motion.section>
  );
}
