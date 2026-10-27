import type { Metadata } from "next";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { getWriterSession } from "@/lib/server/writer-auth";
import { ReplayTourButton } from "@/components/onboarding/replay-tour-button";
import { WriterTour } from "@/components/onboarding/tours";

export const metadata: Metadata = {
  title: "Espace rédacteur - Bobo News",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default async function RedactionLayout({ children }: { children: React.ReactNode }) {
  const session = await getWriterSession();
  return (
    <div className="redaction">
      <header className="redaction__bar">
        <Link href="/redaction" className="redaction__brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.png" alt="" width={32} height={35} />
          <span>
            <strong>Bobo News</strong>
            <small>Espace rédacteur</small>
          </span>
        </Link>
        <div className="redaction__user">
          <ReplayTourButton label="Aide" className="redaction__help" />
          <span>{session?.name}</span>
          <form action="/api/writer-logout" method="post">
            <button type="submit" aria-label="Se déconnecter">
              <LogOut aria-hidden="true" className="h-4 w-4" />
              <span>Déconnexion</span>
            </button>
          </form>
        </div>
      </header>
      <main className="redaction__main">{children}</main>
      <WriterTour />
    </div>
  );
}
