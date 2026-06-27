import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";

export default function NotFound() {
  return (
    <>
      <MediaNavbar />
      <main className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center" id="main-content">
        <p className="text-[11px] font-[800] uppercase tracking-[0.28em] text-[#2563EB]">404</p>
        <h1 className="mt-3 font-serif text-[clamp(32px,5vw,52px)] font-[400] text-[#0F172A]">
          Article introuvable
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-[15px] leading-[1.7] text-[#64748B]">
          Cet article n'est plus disponible dans l'édition actuelle.
          Les flux d'actualités se renouvellent toutes les 5 minutes.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-5 py-3 text-[13px] font-[700] text-white transition hover:bg-[#2563EB]"
          >
            <ArrowLeft size={14} />
            Retour à l'accueil
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] px-5 py-3 text-[13px] font-[700] text-[#475569] transition hover:border-[#0F172A] hover:text-[#0F172A]"
          >
            <RefreshCw size={14} />
            Voir les dernières actus
          </Link>
        </div>
      </main>
      <EditorialFooter />
      <BottomNavigation />
    </>
  );
}
