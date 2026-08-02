"use client";

import Link from "next/link";

export default function ArticleError() {
  return (
    <main className="article-page-shell">
      <div className="mx-auto max-w-2xl px-[var(--container-pad)] text-center">
        <h1 className="text-3xl font-bold text-neutral-950">Cet article est momentanément indisponible</h1>
        <p className="mt-4 text-base leading-7 text-neutral-600">La rédaction vous propose de poursuivre votre lecture avec les dernières actualités.</p>
        <Link href="/" className="touch-target mt-6 inline-flex items-center border border-neutral-950 bg-neutral-950 px-5 py-3 text-sm font-semibold text-white">Voir les dernières actualités</Link>
      </div>
    </main>
  );
}
