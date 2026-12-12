#!/usr/bin/env bash
# Campagne de charge isolée : Worker local (wrangler dev) + D1 locale, 10 k / 50 k / 100 k articles.
# Aucune ressource de production n'est utilisée (D1 et R2 simulés localement).
set -u
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
STATE=${STATE:-/tmp/bobo-loadtest}
cd "$ROOT/apps/worker"
export WRANGLER_SEND_METRICS=false
pkill -f "wrangler dev" 2>/dev/null; sleep 2; rm -rf "$STATE"; mkdir -p "$STATE"
npx wrangler d1 migrations apply bobonews-db --local --persist-to "$STATE/state" > "$STATE/migrate.log" 2>&1
npx wrangler dev --local --persist-to "$STATE/state" --port 8787 --var ADMIN_SECRET:loadtest --var IMAGE_SEARCH_ENABLED:false > "$STATE/dev.log" 2>&1 &
for i in $(seq 1 60); do curl -s -m 2 localhost:8787/health > /dev/null && break; sleep 2; done
# Schéma complet créé par le Worker lui-même (colonnes ajoutées au fil des versions).
for p in "/articles?limit=5&summary=1" "/articles?limit=5" "/articles/search?q=xx" "/articles/x" "/pipeline/health"; do curl -s -m 30 -o /dev/null "localhost:8787$p"; done
DB=$(ls "$STATE"/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite | grep -v metadata)
# Index de production (liste ensurePerformanceIndexes du Worker).
grep -o '"CREATE INDEX IF NOT EXISTS [^"]*"' src/index.ts | tr -d '"' > "$STATE/indexes.sql"
for size in 10000 50000 100000; do
  python3 -I "$ROOT/scripts/loadtest/seed.py" "$DB" "$size"
  python3 -I - "$DB" "$STATE/indexes.sql" <<'PY'
import sqlite3, sys
d = sqlite3.connect(sys.argv[1], timeout=60)
for line in open(sys.argv[2]):
    try: d.execute(line.strip())
    except sqlite3.OperationalError: pass
# Catalogue existant à l'état stable : journal des changements vide.
d.execute("DELETE FROM catalog_changes"); d.execute("DELETE FROM sqlite_sequence WHERE name = 'catalog_changes'")
d.execute("DELETE FROM resilience_state WHERE key LIKE 'detail_cursor%'")
d.commit()
PY
  sleep 16
  STATE="$STATE" "$ROOT/scripts/loadtest/measure.sh" "$DB" "$((size/1000))k"
done
pkill -f "wrangler dev"
