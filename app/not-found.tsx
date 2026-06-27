import Link from "next/link";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";

export default function NotFound() {
  return (
    <div className="media-page">
      <MediaNavbar />
      <main className="ed-shell ed-empty-state" id="main-content">
        <span>404</span>
        <h1>Page introuvable</h1>
        <p>Le contenu demande n'existe pas ou a ete archive.</p>
        <Link className="ed-primary-link" href="/">
          Retour a l'accueil
        </Link>
      </main>
      <EditorialFooter />
      <BottomNavigation />
    </div>
  );
}
