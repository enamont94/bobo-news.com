import { Container } from "@/components/ui/container";

export default function PublicLoading() {
  return <Container className="homepage-skeleton py-5 sm:py-8 lg:py-10" aria-label="Chargement de la une" aria-busy="true"><div className="skeleton-line skeleton-line--wide" /><div className="skeleton-hero"><div className="skeleton-block" /><div className="skeleton-copy"><div className="skeleton-line" /><div className="skeleton-line skeleton-line--title" /><div className="skeleton-line skeleton-line--short" /></div></div><div className="skeleton-row">{[1, 2, 3].map((item) => <div key={item} className="skeleton-card"><div className="skeleton-block" /><div className="skeleton-line" /><div className="skeleton-line skeleton-line--short" /></div>)}</div></Container>;
}
