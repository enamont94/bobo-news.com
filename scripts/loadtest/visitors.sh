#!/usr/bin/env bash
# Visiteurs simultanés (10/100/500/1000) sur un Worker LOCAL peuplé de 10 000 articles.
# Mesure p50/p95/p99, erreurs, lignes D1 lues, opérations R2 et taux de cache.
set -u
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
STATE=${STATE:-/tmp/bobo-visitors}
cd "$ROOT/apps/worker"
export WRANGLER_SEND_METRICS=false
rm -rf "$STATE"; mkdir -p "$STATE"
npx wrangler d1 migrations apply bobonews-db --local --persist-to "$STATE/state" > "$STATE/migrate.log" 2>&1
npx wrangler dev --local --persist-to "$STATE/state" --port 8788 --var ADMIN_SECRET:loadtest --var IMAGE_SEARCH_ENABLED:false > "$STATE/dev.log" 2>&1 &
DEV=$!
W=http://localhost:8788; AUTH="Authorization: Bearer loadtest"
for i in $(seq 1 60); do curl -s -m 2 $W/health > /dev/null && break; sleep 2; done
for p in "/articles?limit=5&summary=1" "/articles/search?q=xx" "/articles/x" "/pipeline/health"; do curl -s -m 30 -o /dev/null "$W$p"; done
DB=$(ls "$STATE"/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite | grep -v metadata)
grep -o '"CREATE INDEX IF NOT EXISTS [^"]*"' src/index.ts | tr -d '"' > "$STATE/indexes.sql"
python3 -I "$ROOT/scripts/loadtest/seed.py" "$DB" 10000 > /dev/null
python3 -I - "$DB" "$STATE/indexes.sql" "$STATE/slugs.json" <<'PY'
import sqlite3, sys, json
d = sqlite3.connect(sys.argv[1], timeout=60)
for line in open(sys.argv[2]):
    try: d.execute(line.strip())
    except sqlite3.OperationalError: pass
d.execute("DELETE FROM catalog_changes"); d.execute("DELETE FROM sqlite_sequence WHERE name = 'catalog_changes'")
d.commit()
# 300 articles : 150 récents, 150 anciens tirés au hasard.
slugs = [r[0] for r in d.execute("SELECT slug FROM article_drafts WHERE status='published' ORDER BY published_at DESC LIMIT 150")]
slugs += [r[0] for r in d.execute("SELECT slug FROM article_drafts WHERE status='published' ORDER BY RANDOM() LIMIT 150")]
json.dump(slugs, open(sys.argv[3], "w"))
PY
sleep 16
curl -s -m 300 -X POST -H "$AUTH" -H 'content-type: application/json' -d '{}' $W/admin/resilience/sync > /dev/null
features() { curl -s -m 60 -H "$AUTH" "$W/admin/mission-control?refresh=1" -o /dev/null; python3 -I -c '
import sqlite3,sys,json
d=sqlite3.connect(sys.argv[1])
print(json.dumps({f:r for f,r in d.execute("SELECT feature, SUM(CASE WHEN feature LIKE \"cache:%\" THEN calls ELSE rows_read END) FROM d1_budget_features GROUP BY feature")}))' "$DB"; }
r2count() { find "$STATE/state/v3/r2" -type f 2>/dev/null | wc -l; }
for c in 10 100 500 1000; do
  before=$(features); r2b=$(r2count)
  result=$(node "$ROOT/scripts/loadtest/visitors.mjs" $W $c 8 "$STATE/slugs.json")
  sleep 32; after=$(features); r2a=$(r2count)
  python3 -I - "$before" "$after" "$result" "$r2b" "$r2a" <<'PY'
import json, sys
b, a, r = json.loads(sys.argv[1]), json.loads(sys.argv[2]), json.loads(sys.argv[3])
delta = {k: a.get(k, 0) - b.get(k, 0) for k in a if a.get(k, 0) != b.get(k, 0)}
rows = sum(v for k, v in delta.items() if ":" not in k and k not in ("monitoring", "budget"))
hit = sum(v for k, v in delta.items() if k in ("cache:memory","cache:coalesced","cache:snapshot","cache:snapshot-fallback","cache:catalog-memory","cache:catalog-r2","cache:catalog-r2-stale","cache:catalog-memory-stale"))
miss = sum(v for k, v in delta.items() if k in ("cache:live","cache:catalog-delta","cache:catalog-rebuild","cache:miss-error"))
r.update({"d1RowsRead": rows, "d1RowsPerRequest": round(rows / r["requests"], 2), "cacheHitRate": round(100 * hit / max(1, hit + miss), 1), "r2NewObjects": int(sys.argv[5]) - int(sys.argv[4]), "cacheEvents": {k: v for k, v in delta.items() if k.startswith("cache:")}})
print(json.dumps(r, ensure_ascii=False))
PY
done
kill $DEV 2>/dev/null; pkill -f "wrangler dev.*8788" 2>/dev/null
