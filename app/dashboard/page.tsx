import { Bot, Plus, Rocket } from "@/components/icons";
import { DashboardShell } from "@/components/dashboard-shell";
import { articles, dashboardMetrics } from "@/lib/content";

export default function DashboardPage() {
  return (
    <DashboardShell>
      <div className="dashboard-header">
        <div>
          <span className="tag">Dashboard</span>
          <h1>Vue generale</h1>
        </div>
        <button className="primary-button" type="button">
          <Plus size={17} />
          Creer un article
        </button>
      </div>

      <section className="grid metric-grid">
        {dashboardMetrics.map((metric) => (
          <div className="metric-card" key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.delta}</small>
          </div>
        ))}
      </section>

      <section className="grid dashboard-grid">
        <div className="panel">
          <h2>Articles programmes</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Titre</th>
                <th>Catégorie</th>
                <th>Statut</th>
                <th>SEO</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((article, index) => (
                <tr key={article.slug}>
                  <td>{article.title}</td>
                  <td>{article.category}</td>
                  <td>
                    <span className="status">{index === 0 ? "Publie" : "Programme"}</span>
                  </td>
                  <td>{92 - index * 3}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <aside className="panel">
          <h2>Briefing IA</h2>
          <div className="stack">
            <p>
              <Bot size={17} /> 18 sujets détectés sur les sources prioritaires.
            </p>
            <p>
              <Rocket size={17} /> 7 publications sociales pretes pour validation.
            </p>
            <p>Top categorie : IA, suivie de Business et Immobilier.</p>
          </div>
        </aside>
      </section>

      <section className="grid dashboard-grid" id="calendar">
        <div className="panel">
          <h2>Calendrier éditorial</h2>
          <table className="table">
            <tbody>
              <tr>
                <td>Lundi</td>
                <td>Analyse economie locale</td>
                <td>09:00</td>
              </tr>
              <tr>
                <td>Mercredi</td>
                <td>Carousel IA en 6 slides</td>
                <td>12:30</td>
              </tr>
              <tr>
                <td>Vendredi</td>
                <td>Synthèse éditoriale hebdomadaire</td>
                <td>08:00</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="panel" id="social">
          <h2>Réseaux sociaux</h2>
          <p>Instagram, Facebook, LinkedIn, X, Threads, Telegram et Pinterest ont chacun leur prompt dedie.</p>
          <div className="meta-row">
            <span className="tag">LinkedIn 94%</span>
            <span className="tag">X 88%</span>
            <span className="tag">Instagram 81%</span>
          </div>
        </div>
      </section>
    </DashboardShell>
  );
}
