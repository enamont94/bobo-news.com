export default function Loading() {
  return (
    <main className="media-page" id="main-content">
      <section className="ed-shell ed-loading" aria-label="Chargement de la page">
        <div className="ed-loading-hero" />
        <div className="ed-loading-stack">
          {Array.from({ length: 3 }, (_, index) => (
            <article className="ed-article-skeleton" key={index} aria-hidden="true">
              <span />
              <div>
                <i />
                <b />
                <em />
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
