import { editorialSlots } from "@/lib/editorial-feed";
import type { Article } from "@/lib/types";

export function EditorialCalendar({ articles }: { articles: Article[] }) {
  const slots = editorialSlots(articles);
  const upcoming = articles.filter((article) => article.status === "scheduled" && Date.parse(article.scheduledAt ?? "") > Date.now())
    .sort((a, b) => Date.parse(a.scheduledAt!) - Date.parse(b.scheduledAt!)).slice(0, 8);
  const format = (time: number) => new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).format(time);
  return <section className="border-y border-neutral-200 py-5" aria-labelledby="editorial-calendar-title">
    <h2 id="editorial-calendar-title" className="text-lg font-semibold">Couverture des dernières 24 heures</h2>
    <p className="mt-1 text-sm text-neutral-600">Heure de Paris · objectif : 1 article/heure de 6 h à 23 h. Vert : publié ; rouge : créneau vide terminé depuis plus de 2 h ; gris : hors plage.</p>
    <ol className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8">{slots.map((slot) => <li key={slot.time} className={`p-2 text-xs ${!slot.active ? "bg-neutral-100 text-neutral-600" : slot.count ? "bg-emerald-100 text-emerald-900" : slot.overdue ? "bg-red-100 text-red-900" : "bg-amber-50 text-amber-900"}`}>
      <time dateTime={new Date(slot.time).toISOString()}>{format(slot.time)}</time><strong className="mt-1 block">{slot.count ? `${slot.count} publié(s)` : !slot.active ? "Hors plage" : "Vide"}</strong>
    </li>)}</ol>
    <h3 className="mt-5 font-semibold">Prochaines publications programmées</h3>
    {upcoming.length ? <ul className="mt-2 space-y-2 text-sm">{upcoming.map((article) => <li key={article.id}><time dateTime={article.scheduledAt}>{format(Date.parse(article.scheduledAt!))}</time> · {article.title}</li>)}</ul> : <p className="mt-2 text-sm text-neutral-600">Aucun article programmé à venir.</p>}
  </section>;
}
