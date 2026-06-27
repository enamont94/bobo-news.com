import { DashboardShell } from "@/components/dashboard-shell";

const rows = [
  ["Top article", "L'IA transforme les redactions locales", "86k vues"],
  ["Top categorie", "IA", "34% du trafic"],
  ["CTR moyen", "Open Graph + Twitter Cards", "7,8%"],
  ["Engagement", "Partages sociaux", "12 430"],
  ["Temps moyen", "Lecture article", "3 min 42"],
];

export default function AnalyticsPage() {
  return (
    <DashboardShell>
      <div className="dashboard-header">
        <div>
          <span className="tag">Analytics</span>
          <h1>Performance</h1>
        </div>
      </div>
      <section className="grid metric-grid">
        {["Pages vues", "CTR", "Commentaires", "Partages"].map((label, index) => (
          <div className="metric-card" key={label}>
            <span>{label}</span>
            <strong>{["1.8M", "7.8%", "4 812", "58k"][index]}</strong>
            <small>+{index + 8}%</small>
          </div>
        ))}
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Indicateurs editoriaux</h2>
        <table className="table">
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]}>
                <td>{row[0]}</td>
                <td>{row[1]}</td>
                <td>{row[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
