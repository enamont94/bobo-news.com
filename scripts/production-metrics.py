"""Mesures de production Cloudflare (API GraphQL, lecture seule).

- D1 : lignes lues/écrites par jour (7 j) et par heure (aujourd'hui), mesure de
  référence de Cloudflare, comparée au compteur interne du Worker.
- D1 : lignes lues par fonctionnalité (requêtes classées), hier et aujourd'hui.
- R2 : opérations de classe A/B du mois, stockage.
- Workers : requêtes par jour.
Variables : CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID.
"""
import datetime as dt
import json
import os
import re
import urllib.request

ACCOUNT = os.environ["CLOUDFLARE_ACCOUNT_ID"]
TOKEN = os.environ["CLOUDFLARE_API_TOKEN"]
NOW = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
TODAY = NOW.date()

FREE = {"d1_read": 5_000_000, "d1_write": 100_000, "r2_a": 1_000_000, "r2_b": 10_000_000, "r2_gb": 10, "workers": 100_000}

# Opérations R2 de classe A (écritures, listes) ; le reste des opérations facturées est de classe B.
R2_CLASS_A = {"ListBuckets", "PutBucket", "ListObjects", "PutObject", "CopyObject", "CompleteMultipartUpload",
              "CreateMultipartUpload", "UploadPart", "UploadPartCopy", "ListMultipartUploads", "ListParts",
              "PutBucketEncryption", "PutBucketCors", "PutBucketLifecycleConfiguration", "LifecycleStorageTierTransition"}
R2_FREE_OPS = {"DeleteObject", "DeleteBucket", "AbortMultipartUpload"}

FEATURES = [
    ("Budget D1 (compteur)", r"d1_budget"),
    ("Résilience (état, journal)", r"resilience_state|catalog_changes"),
    ("Schéma (CREATE/PRAGMA)", r"^\s*(CREATE|PRAGMA|ALTER)|sqlite_master"),
    ("Recherche", r"LIKE \?"),
    ("Page article (slug, sources)", r"slug = \?|article_sources|WHERE id IN"),
    ("Listes publiques", r"status = 'published' AND image_url IS NOT NULL.*ORDER BY published_at DESC LIMIT"),
    ("Podcasts", r"podcast"),
    ("Audience / publicité", r"traffic_events|ad_events|ad_slots|analytics|search_logs"),
    ("Photos (recherche, signature)", r"media_assets|image_api_usage|image_search|image_strategy|branding|photo_"),
    ("IA (llm_calls, modèles)", r"llm_calls|llm_free_models|ai_usage|neurons"),
    ("Pipeline éditorial", r"raw_items|cluster|article_drafts|automation_runs|agent_logs|queue_|pipeline|publishing_slots|sources"),
    ("Articles (autres)", r"\barticles\b"),
]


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
    print(f"  {'jour':<11}{'lignes lues':>13}{'% quota':>9}{'écrites':>10}{'requêtes':>10}")
    for g in acc["d1AnalyticsAdaptiveGroups"]:
        s = g["sum"]
        print(f"  {g['dimensions']['date']:<11}{s['rowsRead']:>13,}{100*s['rowsRead']/FREE['d1_read']:>8.1f}%{s['rowsWritten']:>10,}{s['readQueries']+s['writeQueries']:>10,}")


def d1_hours():
    start = dt.datetime.combine(TODAY - dt.timedelta(days=1), dt.time(), dt.timezone.utc)
    acc = gql("""query($a:String!,$s:Time!,$u:Time!){viewer{accounts(filter:{accountTag:$a}){
      d1AnalyticsAdaptiveGroups(limit:60,filter:{datetimeHour_geq:$s,datetimeHour_leq:$u},orderBy:[datetimeHour_ASC]){sum{rowsRead rowsWritten} dimensions{datetimeHour}}}}}""",
              {"a": ACCOUNT, "s": start.isoformat().replace("+00:00", "Z"), "u": NOW.isoformat().replace("+00:00", "Z")})
    for g in acc["d1AnalyticsAdaptiveGroups"]:
        s = g["sum"]
        print(f"  {g['dimensions']['datetimeHour']}  lues {s['rowsRead']:>10,}  écrites {s['rowsWritten']:>7,}")


def d1_features(day_start, day_end, label):
    acc = gql("""query($a:String!,$s:Time!,$u:Time!){viewer{accounts(filter:{accountTag:$a}){
      d1QueriesAdaptiveGroups(limit:2000,filter:{datetime_geq:$s,datetime_leq:$u},orderBy:[sum_rowsRead_DESC]){count sum{rowsRead rowsWritten} dimensions{query}}}}}""",
              {"a": ACCOUNT, "s": day_start.isoformat().replace("+00:00", "Z"), "u": day_end.isoformat().replace("+00:00", "Z")})
    groups = acc["d1QueriesAdaptiveGroups"]
    totals = {}
    for g in groups:
        query = g["dimensions"]["query"]
        feature = next((name for name, pattern in FEATURES if re.search(pattern, query, re.I | re.S)), "Autres")
        t = totals.setdefault(feature, [0, 0, 0])
        t[0] += g["sum"]["rowsRead"]; t[1] += g["count"]; t[2] += g["sum"]["rowsWritten"]
    total = sum(t[0] for t in totals.values()) or 1
    print(f"  {label} : {total:,} lignes lues ({len(groups)} requêtes distinctes)")
    for feature, (rows, calls, written) in sorted(totals.items(), key=lambda item: -item[1][0]):
        print(f"  {feature:<32}{rows:>12,} lues {100*rows/total:>5.1f}%  {calls:>8,} appels  {rows//max(calls,1):>7,}/appel  {written:>8,} écrites")
    print("  -- 12 requêtes les plus coûteuses")
    for g in groups[:12]:
        text = re.sub(r"\s+", " ", g["dimensions"]["query"])[:220]
        print(f"  {g['sum']['rowsRead']:>11,} | {g['count']:>6} | {text}")


def r2():
    month = TODAY.replace(day=1)
    acc = gql("""query($a:String!,$s:Time!,$u:Time!,$d:Time!){viewer{accounts(filter:{accountTag:$a}){
      ops: r2OperationsAdaptiveGroups(limit:200,filter:{datetime_geq:$s,datetime_leq:$u}){sum{requests} dimensions{actionType bucketName}}
      today: r2OperationsAdaptiveGroups(limit:200,filter:{datetime_geq:$d,datetime_leq:$u}){sum{requests} dimensions{actionType}}
      storage: r2StorageAdaptiveGroups(limit:20,filter:{datetime_geq:$d,datetime_leq:$u},orderBy:[datetime_DESC]){max{objectCount payloadSize metadataSize} dimensions{bucketName datetime}}}}}""",
              {"a": ACCOUNT, "s": f"{month}T00:00:00Z", "u": NOW.isoformat().replace("+00:00", "Z"), "d": f"{TODAY - dt.timedelta(days=1)}T00:00:00Z"})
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
    seen = set()
    for g in acc["storage"]:
        name = g["dimensions"]["bucketName"]
        if name in seen:
            continue
        seen.add(name)
        size = (g["max"]["payloadSize"] + g["max"]["metadataSize"]) / 1e9
        print(f"  Stockage {name} : {g['max']['objectCount']:,} objets, {size:.3f} Go ({100*size/FREE['r2_gb']:.1f}% de 10 Go)")


def workers():
    acc = gql("""query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){
      workersInvocationsAdaptive(limit:200,filter:{date_geq:$d},orderBy:[date_ASC]){sum{requests subrequests errors} dimensions{date scriptName}}}}}""",
              {"a": ACCOUNT, "d": str(TODAY - dt.timedelta(days=3))})
    per_day = {}
    for g in acc["workersInvocationsAdaptive"]:
        d = g["dimensions"]["date"]
        per_day.setdefault(d, []).append((g["dimensions"]["scriptName"], g["sum"]["requests"], g["sum"]["errors"], g["sum"]["subrequests"]))
    for d, rows in per_day.items():
        total = sum(r[1] for r in rows)
        detail = ", ".join(f"{name} {req:,} (err {err:,})" for name, req, err, _ in sorted(rows, key=lambda r: -r[1]))
        print(f"  {d} : {total:,} requêtes ({100*total/FREE['workers']:.1f}% de 100 000/j) — {detail}")


section("D1 : lignes par jour (mesure Cloudflare, quota gratuit 5 M lues / 100 k écrites)")
safe(d1_days)
section("D1 : lignes par heure (hier et aujourd'hui, UTC)")
safe(d1_hours)
yesterday = dt.datetime.combine(TODAY - dt.timedelta(days=1), dt.time(), dt.timezone.utc)
midnight = dt.datetime.combine(TODAY, dt.time(), dt.timezone.utc)
section("D1 : lignes lues par fonctionnalité — hier (journée complète)")
safe(lambda: d1_features(yesterday, midnight - dt.timedelta(seconds=1), str(yesterday.date())))
section("D1 : lignes lues par fonctionnalité — aujourd'hui (depuis 00:00 UTC)")
safe(lambda: d1_features(midnight, NOW, f"{TODAY} jusqu'à {NOW.time()} UTC"))
section("R2 : opérations et stockage (quota gratuit : 1 M classe A et 10 M classe B par mois, 10 Go)")
safe(r2)
section("Workers : requêtes par jour (quota gratuit 100 000/j)")
safe(workers)
