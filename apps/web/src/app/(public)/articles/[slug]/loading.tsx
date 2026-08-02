export default function ArticleLoading() {
  return (
    <main className="article-page-shell" aria-busy="true" aria-label="Chargement de l’article">
      <div className="mx-auto max-w-[1280px] px-[var(--container-pad)]">
        <div className="skeleton-line skeleton-line--short" />
        <div className="skeleton-line skeleton-line--wide mt-8 max-w-4xl" />
        <div className="skeleton-line skeleton-line--title mt-4 max-w-3xl" />
        <div className="skeleton-block mt-8 aspect-[1200/675] w-full max-w-[1200px]" />
        <div className="mx-auto mt-12 max-w-[760px] space-y-4">
          <div className="skeleton-line skeleton-line--wide" />
          <div className="skeleton-line skeleton-line--wide" />
          <div className="skeleton-line skeleton-line--short" />
        </div>
      </div>
    </main>
  );
}
