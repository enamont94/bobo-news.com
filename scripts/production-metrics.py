"""Mesures de production Cloudflare (lecture seule), affichées et, avec --store, rangées
dans la table D1 ops_metrics que lit Mission Control (3 lignes écrites, aucune lue).

- D1 : lignes lues/écrites par jour (7 j) et par heure ; mesure de référence de
  Cloudflare (inclut les requêtes externes au Worker).
- D1 : lignes lues par fonctionnalité (requêtes classées), hier et aujourd'hui.
- R2 : opérations de classe A/B du mois, stockage. Workers : requêtes par jour.
- Disponibilité : pages et API publiques (code HTTP, durée, source du cache).
- Déploiements : derniers workflows GitHub Actions (si GITHUB_TOKEN est fourni).
Variables : CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, [GITHUB_TOKEN, GITHUB_REPOSITORY].
"""
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

ACCOUNT = os.environ["CLOUDFLARE_ACCOUNT_ID"]
TOKEN = os.environ["CLOUDFLARE_API_TOKEN"]
D1_DATABASE_ID = "5c2ed537-da5d-4045-aaf9-41fcad9f44db"
WORKER = "https://bobonews-automation.nessimrami123.workers.dev"
SITE = "https://bobo-news.com"
NOW = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
TODAY = NOW.date()
RESULT = {"cloudflare": {"d1": {}, "r2": {}, "workers": {}}, "availability": {}, "deployments": {}}

FREE = {"d1_read": 5_000_000, "d1_write": 100_000, "r2_a": 1_000_000, "r2_b": 10_000_000, "r2_gb": 10, "workers": 100_000}

# Opérations R2 de classe A (écritures, listes) ; le reste des opérations facturées est de classe B.
R2_CLASS_A = {"ListBuckets", "PutBucket", "ListObjects", "PutObject", "CopyObject", "CompleteMultipartUpload",
              "CreateMultipartUpload", "UploadPart", "UploadPartCopy", "ListMultipartUploads", "ListParts",
              "PutBucketEncryption", "PutBucketCors", "PutBucketLifecycleConfiguration", "LifecycleStorageTierTransition"}
R2_FREE_OPS = {"DeleteObject", "DeleteBucket", "AbortMultipartUpload"}

# Même classement que le Worker (src/cache/d1-budget.ts).
FEATURES = [
    ("budget", r"d1_budget"),
    ("resilience", r"resilience_state|catalog_changes|search_index"),
    ("schema", r"^\s*(CREATE|PRAGMA|ALTER|DROP)|sqlite_master|pragma_table_info"),
    ("search", r"LIKE \?"),
    ("monitoring", r"ops_metrics|supervisor_|incidents|agent_logs|automation_runs|queue_events|queue_failures"),
    ("article", r"slug = \?|article_sources|WHERE id IN"),
    ("lists", r"status = 'published' AND image_url IS NOT NULL.*ORDER BY published_at DESC LIMIT"),
    ("podcasts", r"podcast"),
    ("audience", r"traffic_events|ad_events|ad_slots|analytics|search_logs"),
    ("photos", r"media_assets|image_api_usage|image_search|image_strategy|photo_branding|photo_retrofit|serper|google_image"),
    ("ai", r"llm_calls|llm_free_models|ai_usage|neurons"),
    ("pipeline", r"raw_items|cluster|article_drafts|pipeline|publishing_slots|sources"),
    ("articles", r"\barticles\b"),
]


def iso(value):
    return value.isoformat().replace("+00:00", "Z")


def gql(query, variables):
    request = urllib.request.Request(
        "https://api.cloudflare.com/client/v4/graphql",
        data=json.dumps({"query": query, "variables": variables}).encode(),
        headers={"Authorization": f"Bearer {TOKEN}", "content-type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        data = json.load(response)
    if data.get("errors"):
        raise RuntimeError(json.dumps(data["errors"])[:800])
    return data["data"]["viewer"]["accounts"][0]


def section(title):
    print(f"\n=== {title}")


def safe(fn):
    try:
        fn()
    except Exception as error:  # noqa: BLE001 - une mesure absente ne bloque pas les autres
        print("  indisponible :", error)


def d1_days():
    acc = gql("""query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){
      d1AnalyticsAdaptiveGroups(limit:40,filter:{date_geq:$d},orderBy:[date_ASC]){sum{rowsRead rowsWritten readQueries writeQueries} dimensions{date}}}}}""",
              {"a": ACCOUNT, "d": str(TODAY - dt.timedelta(days=7))})
    days = []
    print(f"  {'jour':<11}{'lignes lues':>13}{'% quota':>9}{'écrites':>10}{'requêtes':>10}")
    for g in acc["d1AnalyticsAdaptiveGroups"]:
        s = g["sum"]
        days.append({"day": g["dimensions"]["date"], "rowsRead": s["rowsRead"], "rowsWritten": s["rowsWritten"], "queries": s["readQueries"] + s["writeQueries"]})
        print(f"  {g['dimensions']['date']:<11}{s['rowsRead']:>13,}{100*s['rowsRead']/FREE['d1_read']:>8.1f}%{s['rowsWritten']:>10,}{s['readQueries']+s['writeQueries']:>10,}")
    RESULT["cloudflare"]["d1"]["days"] = days
    today = next((d for d in days if d["day"] == str(TODAY)), None)
    if today:
        midnight = dt.datetime.combine(TODAY, dt.time(), dt.timezone.utc)
        elapsed = max(1800, (NOW - midnight).total_seconds())
        RESULT["cloudflare"]["d1"]["today"] = today
        RESULT["cloudflare"]["d1"]["projection"] = int(today["rowsRead"] * 86400 / elapsed)
        print(f"  Projection 24 h (rythme depuis minuit) : {RESULT['cloudflare']['d1']['projection']:,} lignes")


def d1_hours():
    start = dt.datetime.combine(TODAY - dt.timedelta(days=1), dt.time(), dt.timezone.utc)
    acc = gql("""query($a:String!,$s:Time!,$u:Time!){viewer{accounts(filter:{accountTag:$a}){
      d1AnalyticsAdaptiveGroups(limit:60,filter:{datetimeHour_geq:$s,datetimeHour_leq:$u},orderBy:[datetimeHour_ASC]){sum{rowsRead rowsWritten} dimensions{datetimeHour}}}}}""",
              {"a": ACCOUNT, "s": iso(start), "u": iso(NOW)})
    hours = []
    for g in acc["d1AnalyticsAdaptiveGroups"]:
        s = g["sum"]
        hours.append({"hour": g["dimensions"]["datetimeHour"], "rowsRead": s["rowsRead"], "rowsWritten": s["rowsWritten"]})
        print(f"  {g['dimensions']['datetimeHour']}  lues {s['rowsRead']:>10,}  écrites {s['rowsWritten']:>7,}")
    RESULT["cloudflare"]["d1"]["hours"] = hours


def d1_features(day_start, day_end, label, key):
    acc = gql("""query($a:String!,$s:Time!,$u:Time!){viewer{accounts(filter:{accountTag:$a}){
      d1QueriesAdaptiveGroups(limit:2000,filter:{datetime_geq:$s,datetime_leq:$u},orderBy:[sum_rowsRead_DESC]){count sum{rowsRead rowsWritten} dimensions{query}}}}}""",
              {"a": ACCOUNT, "s": iso(day_start), "u": iso(day_end)})
    groups = acc["d1QueriesAdaptiveGroups"]
    totals = {}
    for g in groups:
        query = g["dimensions"]["query"]
        feature = next((name for name, pattern in FEATURES if re.search(pattern, query, re.I | re.S)), "other")
        t = totals.setdefault(feature, [0, 0, 0])
        t[0] += g["sum"]["rowsRead"]; t[1] += g["count"]; t[2] += g["sum"]["rowsWritten"]
    total = sum(t[0] for t in totals.values()) or 1
    print(f"  {label} : {total:,} lignes lues ({len(groups)} requêtes distinctes)")
    rows = []
    for feature, (read, calls, written) in sorted(totals.items(), key=lambda item: -item[1][0]):
        rows.append({"feature": feature, "rowsRead": read, "calls": calls, "rowsWritten": written})
        print(f"  {feature:<14}{read:>12,} lues {100*read/total:>5.1f}%  {calls:>8,} appels  {read//max(calls,1):>7,}/appel  {written:>8,} écrites")
    top = []
    print("  -- 12 requêtes les plus coûteuses")
    for g in groups[:12]:
        text = re.sub(r"\s+", " ", g["dimensions"]["query"])[:220]
        top.append({"rowsRead": g["sum"]["rowsRead"], "calls": g["count"], "query": text})
        print(f"  {g['sum']['rowsRead']:>11,} | {g['count']:>6} | {text}")
    RESULT["cloudflare"]["d1"][key] = {"total": total, "features": rows, "top": top[:8]}


def r2():
    month = TODAY.replace(day=1)
    acc = gql("""query($a:String!,$s:Time!,$u:Time!,$d:Time!){viewer{accounts(filter:{accountTag:$a}){
      ops: r2OperationsAdaptiveGroups(limit:200,filter:{datetime_geq:$s,datetime_leq:$u}){sum{requests} dimensions{actionType bucketName}}
      today: r2OperationsAdaptiveGroups(limit:200,filter:{datetime_geq:$d,datetime_leq:$u}){sum{requests} dimensions{actionType}}
      storage: r2StorageAdaptiveGroups(limit:20,filter:{datetime_geq:$d,datetime_leq:$u},orderBy:[datetime_DESC]){max{objectCount payloadSize metadataSize} dimensions{bucketName datetime}}}}}""",
              {"a": ACCOUNT, "s": f"{month}T00:00:00Z", "u": iso(NOW), "d": f"{TODAY - dt.timedelta(days=1)}T00:00:00Z"})

    def classes(groups):
        a = sum(g["sum"]["requests"] for g in groups if g["dimensions"]["actionType"] in R2_CLASS_A)
        b = sum(g["sum"]["requests"] for g in groups if g["dimensions"]["actionType"] not in R2_CLASS_A | R2_FREE_OPS)
        return a, b
    a, b = classes(acc["ops"])
    days = TODAY.day
    print(f"  Mois en cours ({days} j) : classe A {a:,} ({100*a/FREE['r2_a']:.1f}% de 1 M/mois), classe B {b:,} ({100*b/FREE['r2_b']:.1f}% de 10 M/mois)")
    print(f"  Projection 30 j : classe A {a*30//days:,}, classe B {b*30//days:,}")
    ta, tb = classes(acc["today"])
    print(f"  Hier + aujourd'hui : classe A {ta:,}, classe B {tb:,}")
    by_action = {}
    for g in acc["ops"]:
        by_action[g["dimensions"]["actionType"]] = by_action.get(g["dimensions"]["actionType"], 0) + g["sum"]["requests"]
    print("  Par opération (mois) :", ", ".join(f"{k} {v:,}" for k, v in sorted(by_action.items(), key=lambda kv: -kv[1])))
    storage = {}
    for g in acc["storage"]:
        name = g["dimensions"]["bucketName"]
        if name in storage:
            continue
        size = (g["max"]["payloadSize"] + g["max"]["metadataSize"]) / 1e9
        storage[name] = {"objects": g["max"]["objectCount"], "gb": round(size, 4)}
        print(f"  Stockage {name} : {g['max']['objectCount']:,} objets, {size:.3f} Go ({100*size/FREE['r2_gb']:.1f}% de 10 Go)")
    RESULT["cloudflare"]["r2"] = {"month": {"classA": a, "classB": b, "days": days}, "projection30": {"classA": a * 30 // days, "classB": b * 30 // days},
                                  "lastTwoDays": {"classA": ta, "classB": tb}, "byAction": by_action, "storage": storage,
                                  "limits": {"classA": FREE["r2_a"], "classB": FREE["r2_b"], "gb": FREE["r2_gb"]}}


def workers():
    acc = gql("""query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){
      workersInvocationsAdaptive(limit:200,filter:{date_geq:$d},orderBy:[date_ASC]){sum{requests subrequests errors} dimensions{date scriptName}}}}}""",
              {"a": ACCOUNT, "d": str(TODAY - dt.timedelta(days=3))})
    per_day = {}
    for g in acc["workersInvocationsAdaptive"]:
        d = g["dimensions"]["date"]
        per_day.setdefault(d, []).append((g["dimensions"]["scriptName"], g["sum"]["requests"], g["sum"]["errors"], g["sum"]["subrequests"]))
    days = []
    for d, rows in per_day.items():
        total = sum(r[1] for r in rows)
        days.append({"day": d, "requests": total, "errors": sum(r[2] for r in rows), "scripts": {name: req for name, req, _, _ in rows}})
        detail = ", ".join(f"{name} {req:,} (err {err:,})" for name, req, err, _ in sorted(rows, key=lambda r: -r[1]))
        print(f"  {d} : {total:,} requêtes ({100*total/FREE['workers']:.1f}% de 100 000/j) — {detail}")
    RESULT["cloudflare"]["workers"] = {"days": days, "limit": FREE["workers"]}


def probe(url, headers=None):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (BoboNews Mission Control)", **(headers or {})})
    started = time.time()
    try:
        with urllib.request.urlopen(request, timeout=40) as response:
            body = response.read()
            return {"status": response.status, "ms": int((time.time() - started) * 1000), "bytes": len(body), "cache": response.headers.get("x-bobo-cache"), "body": body}
    except urllib.error.HTTPError as error:
        return {"status": error.code, "ms": int((time.time() - started) * 1000), "bytes": 0, "cache": error.headers.get("x-bobo-cache") if error.headers else None, "body": b""}
    except Exception as error:  # noqa: BLE001
        return {"status": 0, "ms": int((time.time() - started) * 1000), "bytes": 0, "cache": None, "error": str(error)[:200], "body": b""}


def availability():
    checks = []
    listing = probe(f"{WORKER}/articles?limit=500&summary=1")
    try:
        slugs = [x["slug"] for x in json.loads(listing["body"] or b"[]")]
    except Exception:  # noqa: BLE001
        slugs = []
    targets = [("API liste", f"{WORKER}/articles?limit=500&summary=1"), ("API catégorie", f"{WORKER}/articles?limit=500&summary=1&category=Sport"),
               ("API recherche", f"{WORKER}/articles/search?q=france"), ("Accueil", f"{SITE}/"), ("Catégorie", f"{SITE}/france"),
               ("Sitemap", f"{SITE}/sitemap.xml"), ("RSS", f"{SITE}/rss.xml")]
    if slugs:
        targets += [("API article récent", f"{WORKER}/articles/{slugs[0]}"), ("Article récent", f"{SITE}/articles/{slugs[0]}"),
                    ("Article ancien", f"{SITE}/articles/{slugs[-1]}")]
    for label, url in targets:
        result = probe(url)
        result.pop("body", None)
        checks.append({"label": label, "url": url, **result})
        print(f"  {result['status']} {result['ms']:>6} ms cache={result.get('cache') or '-'} {label} {url}")
    ok = sum(1 for c in checks if c["status"] == 200)
    RESULT["availability"] = {"checkedAt": iso(NOW), "ok": ok, "total": len(checks), "listSize": len(slugs), "checks": checks}
    print(f"  {ok}/{len(checks)} réponses 200")


def deployments():
    token = os.environ.get("GITHUB_TOKEN")
    repo = os.environ.get("GITHUB_REPOSITORY", "enamont94/bobo-news.com")
    if not token:
        print("  GITHUB_TOKEN absent")
        return
    request = urllib.request.Request(f"https://api.github.com/repos/{repo}/actions/runs?per_page=30", headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(request, timeout=30) as response:
        runs = json.load(response)["workflow_runs"]
    keep = [{"name": r["name"], "status": r["status"], "conclusion": r["conclusion"], "sha": r["head_sha"][:7], "branch": r["head_branch"], "at": r["created_at"], "url": r["html_url"]} for r in runs]
    deploys = [r for r in keep if r["name"] == "Deploy Worker"][:5]
    RESULT["deployments"] = {"lastDeploy": deploys[0] if deploys else None, "deploys": deploys, "recent": keep[:10]}
    for r in deploys:
        print(f"  {r['at']} {r['sha']} {r['status']} {r['conclusion']} {r['name']}")
    # Minutes GitHub Actions du mois (dépôt privé : 2 000 min gratuites/mois), estimées par
    # la durée de chaque run arrondie à la minute supérieure (facturation par job).
    month = f"{TODAY.replace(day=1)}"
    minutes, runs_count, page = 0, 0, 1
    while page <= 10:
        url = f"https://api.github.com/repos/{repo}/actions/runs?per_page=100&page={page}&created=%3E%3D{month}"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"}), timeout=30) as response:
            batch = json.load(response)["workflow_runs"]
        for r in batch:
            if r.get("run_started_at") and r.get("updated_at") and r["status"] == "completed":
                seconds = (dt.datetime.fromisoformat(r["updated_at"].replace("Z", "+00:00")) - dt.datetime.fromisoformat(r["run_started_at"].replace("Z", "+00:00"))).total_seconds()
                minutes += max(1, -(-int(seconds) // 60))
                runs_count += 1
        if len(batch) < 100:
            break
        page += 1
    projection = minutes * 30 // max(TODAY.day, 1)
    RESULT["deployments"]["actions"] = {"month": month, "runs": runs_count, "minutes": minutes, "projection30": projection, "limit": 2000}
    print(f"  GitHub Actions ce mois : {runs_count} runs, ≈ {minutes} min (projection 30 j ≈ {projection} min sur 2 000 gratuites)")


def d1_execute(sql, params):
    request = urllib.request.Request(
        f"https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}/d1/database/{D1_DATABASE_ID}/query",
        data=json.dumps({"sql": sql, "params": params}).encode(),
        headers={"Authorization": f"Bearer {TOKEN}", "content-type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            data = json.load(response)
    except urllib.error.HTTPError as error:
        raise RuntimeError(f"HTTP {error.code} : {error.read().decode(errors='replace')[:400]}") from None
    if not data.get("success"):
        raise RuntimeError(json.dumps(data.get("errors"))[:500])


def store():
    d1_execute("CREATE TABLE IF NOT EXISTS ops_metrics (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)", [])
    for key in ("cloudflare", "availability", "deployments"):
        if RESULT.get(key):
            d1_execute("INSERT INTO ops_metrics (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP",
                       [key, json.dumps(RESULT[key], ensure_ascii=False)])
    print("  métriques rangées dans ops_metrics")


section("D1 : lignes par jour (mesure Cloudflare, quota gratuit 5 M lues / 100 k écrites)")
safe(d1_days)
section("D1 : lignes par heure (hier et aujourd'hui, UTC)")
safe(d1_hours)
yesterday = dt.datetime.combine(TODAY - dt.timedelta(days=1), dt.time(), dt.timezone.utc)
midnight = dt.datetime.combine(TODAY, dt.time(), dt.timezone.utc)
section("D1 : lignes lues par fonctionnalité — hier (journée complète)")
safe(lambda: d1_features(yesterday, midnight - dt.timedelta(seconds=1), str(yesterday.date()), "featuresYesterday"))
section("D1 : lignes lues par fonctionnalité — aujourd'hui (depuis 00:00 UTC)")
safe(lambda: d1_features(midnight, NOW, f"{TODAY} jusqu'à {NOW.time()} UTC", "featuresToday"))
section("R2 : opérations et stockage (quota gratuit : 1 M classe A et 10 M classe B par mois, 10 Go)")
safe(r2)
section("Workers : requêtes par jour (quota gratuit 100 000/j)")
safe(workers)
if "--probe" in sys.argv:
    section("Disponibilité (pages et API publiques)")
    safe(availability)
    section("Déploiements")
    safe(deployments)
if "--store" in sys.argv:
    section("Mission Control")
    safe(store)

# Alertes : avec --alert, code de sortie non nul (workflow en échec => notification GitHub
# au propriétaire) si D1 dépasse 50 % du budget interne (500 k) ou si le site ne répond plus.
if "--alert" in sys.argv:
    section("Alertes")
    alerts = []
    today_rows = (RESULT.get("cloudflare", {}).get("d1", {}).get("today") or {}).get("rowsRead")
    projection = RESULT.get("cloudflare", {}).get("d1", {}).get("projection")
    if today_rows is not None:
        for pct in (90, 75, 50):
            if today_rows >= 500_000 * pct / 100:
                alerts.append(f"D1 : {today_rows:,} lignes lues aujourd'hui, {pct} % du budget interne de 500 000 atteint")
                break
    if projection and projection >= 500_000:
        alerts.append(f"D1 : projection 24 h {projection:,} lignes, au-delà du budget interne de 500 000")
    avail = RESULT.get("availability")
    if avail:
        down = [c["label"] for c in avail["checks"] if c["status"] != 200 and not c["label"].startswith("API")]
        if down:
            alerts.append("Site : pages publiques en erreur : " + ", ".join(down))
        api_down = [c["label"] for c in avail["checks"] if c["status"] != 200 and c["label"].startswith("API")]
        if len(api_down) >= 3:
            alerts.append("Worker : API publiques en erreur : " + ", ".join(api_down))
    for alert in alerts:
        print(f"::error::{alert}")
    print(f"  {len(alerts)} alerte(s)")
    if alerts:
        sys.exit(2)
