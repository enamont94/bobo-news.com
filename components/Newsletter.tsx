export function Newsletter() {
  return (
    <section className="grid gap-6 border-y border-[#111827] bg-[#111827] p-6 text-white md:grid-cols-[1fr_auto]" aria-labelledby="newsletter-title">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.24em] text-[#FBBF24]">Briefing</p>
        <h2 id="newsletter-title" className="mt-2 text-3xl font-black">
          Recevoir le signal, pas le bruit.
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">
          Un résumé éditorial clair des sujets qui structurent la journée, préparé pour une lecture rapide.
        </p>
      </div>
      <form className="flex flex-col gap-3 sm:min-w-[360px] sm:flex-row" action="/api/newsletter" method="post">
        <label className="sr-only" htmlFor="newsletter-email">
          Adresse email
        </label>
        <input
          className="min-h-11 flex-1 border border-white/20 bg-white px-4 text-sm text-[#111827] placeholder:text-[#6B7280] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]"
          id="newsletter-email"
          name="email"
          placeholder="prenom@entreprise.com"
          type="email"
        />
        <button className="min-h-11 bg-[#D97706] px-5 text-sm font-black uppercase tracking-[0.14em] text-white transition hover:bg-[#B45309] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBF24]" type="submit">
          S'inscrire
        </button>
      </form>
    </section>
  );
}
