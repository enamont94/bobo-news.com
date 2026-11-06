import { Container } from "@/components/ui/container";

export default function PublicLoading() {
  return <div role="status" aria-label="Chargement de la page" aria-busy="true"><Container className="homepage-skeleton py-[var(--space-page-y)]"><div className="skeleton-line skeleton-line--wide" /><div className="skeleton-hero"><div className="skeleton-block" /><div className="skeleton-copy"><div className="skeleton-line" /><div className="skeleton-line skeleton-line--title" /><div className="skeleton-line skeleton-line--short" /></div></div><div className="skeleton-row">{[1, 2, 3].map((item) => <div key={item} className="skeleton-card"><div className="skeleton-block" /><div className="skeleton-line" /><div className="skeleton-line skeleton-line--short" /></div>)}</div></Container></div>;
}
