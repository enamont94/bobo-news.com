/**
 * Service français qui intervient dans l'histoire (gendarmerie, pompiers, police, SAMU) :
 * photo de contexte neutre quand rien de plus précis n'existe. Le code, et non le modèle,
 * vérifie que l'article ET la fiche de la photo citent le même service.
 */
type Story = { title: string; excerpt?: string | null; content?: string | null; category?: string | null };
const SERVICES: Array<{ pattern: RegExp; scene: string }> = [
  { pattern: /\bgendarm/, scene: "véhicule gendarmerie nationale" },
  { pattern: /\b(sapeurs?[- ]pompiers?|pompiers?)\b/, scene: "véhicule sapeurs-pompiers France" },
  { pattern: /\b(police nationale|policiers?|commissariat|brigade criminelle|police judiciaire)\b/, scene: "véhicule police nationale France" },
  { pattern: /\b(samu|smur)\b/, scene: "ambulance SAMU France" },
];
const acting = (story: Story) => {
  if (!/^(france|faits[- ]divers|societe|société|justice)$/i.test(story.category ?? "")) return [];
  const body = `${story.title} ${story.excerpt ?? ""} ${(story.content ?? "").slice(0, 2500)}`.toLowerCase();
  return SERVICES.filter(({ pattern }) => pattern.test(body));
};
export const serviceScenes = (story: Story) => acting(story).map(({ scene }) => scene).slice(0, 2);
export function sharesService(story: Story, entry: { title: string; description?: string; categories?: string[] }) {
  const card = `${entry.title} ${entry.description ?? ""} ${(entry.categories ?? []).join(" ")}`.replace(/_/g, " ").toLowerCase();
  return acting(story).some(({ pattern }) => pattern.test(card));
}
