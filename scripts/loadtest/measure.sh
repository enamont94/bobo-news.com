#!/usr/bin/env bash
# Mesure des lignes D1 lues par scénario sur le Worker LOCAL (wrangler dev).
# Usage : measure.sh <fichier.sqlite> <étiquette>
set -u
DB="$1"; LABEL="$2"; W=http://localhost:8787; AUTH="Authorization: Bearer loadtest"
total() { python3 -I -c 'import sqlite3,sys,datetime;d=sqlite3.connect(sys.argv[1]);r=d.execute("SELECT COALESCE(SUM(rows_read),0) FROM d1_budget_features WHERE feature NOT LIKE \"cache:%\" AND feature NOT IN (\"monitoring\",\"budget\")").fetchone();print(r[0])' "$DB" 2>/dev/null || echo 0; }
flush() { curl -s -m 60 -H "$AUTH" "$W/admin/mission-control?refresh=1" -o /dev/null; }
step() { # étiquette, commande
  flush; local before; before=$(total)
  local t0; t0=$(date +%s%N); eval "$2" > ${STATE:-/tmp/bobo-loadtest}/last.out 2>&1; local ms=$(( ($(date +%s%N)-t0)/1000000 ))
  flush; local after; after=$(total)
  printf "%-10s %-48s %10s lignes  %6s ms  %s\n" "$LABEL" "$1" "$((after-before))" "$ms" "$(head -c 160 ${STATE:-/tmp/bobo-loadtest}/last.out | tr '\n' ' ')"
}
step "sync initial (listes, index, migration)" "curl -s -m 300 -X POST -H '$AUTH' -H 'content-type: application/json' -d '{}' $W/admin/resilience/sync"
step "sync suivant sans changement" "curl -s -m 300 -X POST -H '$AUTH' -H 'content-type: application/json' -d '{\"migrate\":false}' $W/admin/resilience/sync"
step "liste accueil (500)" "curl -s -m 60 -o /dev/null -w '%{http_code}' '$W/articles?limit=500&summary=1'"
step "liste rubrique Sport (500)" "curl -s -m 60 -o /dev/null -w '%{http_code}' '$W/articles?limit=500&summary=1&category=Sport'"
step "8 listes x 20 visites" "for i in \$(seq 1 20); do for c in '' France International Tech Sport Politique Science Culture; do curl -s -o /dev/null '$W/articles?limit=500&summary=1&category='\$c; done; done; echo ok"
step "recherche (10 requêtes distinctes)" "for q in retraites climat rugby santé Paris vaccin bourse cinéma fusée emploi; do curl -s -o /dev/null -w '%{http_code} ' '$W/articles/search?q='\$q; done"
step "page article ancienne (froide)" "curl -s -m 60 -o /dev/null -w '%{http_code}' '$W/articles/article-test-7'"
step "page article ancienne (2e visite)" "curl -s -m 60 -o /dev/null -w '%{http_code}' '$W/articles/article-test-7'"
step "50 modifications puis sync (delta)" "python3 -I -c 'import sqlite3,sys;d=sqlite3.connect(sys.argv[1],timeout=30);d.execute(\"UPDATE article_drafts SET title = title || \\\" (maj)\\\" WHERE id IN (SELECT id FROM article_drafts WHERE status=\\\"published\\\" ORDER BY id DESC LIMIT 50)\");d.commit()' '$DB'; sleep 16; curl -s -m 300 -X POST -H '$AUTH' -H 'content-type: application/json' -d '{\"migrate\":false}' $W/admin/resilience/sync"
step "liste accueil après changements" "sleep 16; curl -s -m 60 -o /dev/null -w '%{http_code}' '$W/articles?limit=500&summary=1'"
step "Mission Control (rafraîchi)" "curl -s -m 60 -H '$AUTH' -o /dev/null -w '%{http_code}' '$W/admin/mission-control?refresh=1'"
