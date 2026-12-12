/**
 * Nombre d'articles qu'il reste permis de rédiger aujourd'hui.
 * - Passage global (toutes rubriques) : cible totale moins articles publiés valides.
 * - Créneau ciblé sur une ou quelques rubriques : seul le plafond quotidien compte,
 *   la cible de la rubrique étant appliquée rubrique par rubrique (`missing`).
 */
export function remainingDailyGenerations(targets: { targetTotal: number; publishedValidTotal: number }, scoped: boolean, dailyCap: number) {
  if (scoped) return Math.max(0, dailyCap - targets.publishedValidTotal);
  return Math.max(0, targets.targetTotal - targets.publishedValidTotal);
}
