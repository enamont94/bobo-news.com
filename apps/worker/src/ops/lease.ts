/**
 * Verrou à expiration dans D1 (table resilience_state) : protège un traitement contre
 * les exécutions concurrentes (crons qui se chevauchent, file d'attente, appels admin).
 * Un traitement interrompu (Worker redémarré, délai dépassé) libère le verrou à
 * l'expiration : le passage suivant reprend sans intervention.
 * Coût : une écriture pour prendre, une pour rendre, aucune lecture de table.
 */
export async function acquireLease(db: D1Database, name: string, ttlMs: number, now = Date.now()) {
  const result = await db.prepare(
    "INSERT INTO resilience_state (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE resilience_state.value < ?",
  ).bind(`lease:${name}`, new Date(now + ttlMs).toISOString(), new Date(now).toISOString()).run();
  return Number(result.meta?.changes ?? 0) > 0;
}

export async function releaseLease(db: D1Database, name: string) {
  await db.prepare("UPDATE resilience_state SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?")
    .bind(new Date(0).toISOString(), `lease:${name}`).run();
}
