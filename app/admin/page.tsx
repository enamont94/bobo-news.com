import { SimpleIcon } from "@/components/icons";
import { DashboardShell } from "@/components/dashboard-shell";
import { articles } from "@/lib/content";

const actions = [
  { label: "Modifier", icon: SimpleIcon },
  { label: "Previsualiser", icon: SimpleIcon },
  { label: "Dupliquer", icon: SimpleIcon },
  { label: "Publier", icon: SimpleIcon },
  { label: "Archiver", icon: SimpleIcon },
  { label: "Supprimer", icon: SimpleIcon },
];

export default function AdminPage() {
  return (
    <DashboardShell>
      <div className="dashboard-header">
        <div>
          <span className="tag">Administration</span>
          <h1>Articles</h1>
        </div>
        <button className="primary-button" type="button">
          Creer un article
        </button>
      </div>
      <section className="panel">
        <h2>Gestion éditoriale</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Article</th>
              <th>Auteur IA</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {articles.map((article) => (
              <tr key={article.slug}>
                <td>{article.title}</td>
                <td>{article.author}</td>
                <td>{article.date}</td>
                <td>
                  <div className="meta-row">
                    {actions.slice(0, 4).map((action) => {
                      const Icon = action.icon;
                      return (
                        <button className="icon-button" aria-label={action.label} key={action.label} type="button">
                          <Icon size={16} />
                        </button>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
