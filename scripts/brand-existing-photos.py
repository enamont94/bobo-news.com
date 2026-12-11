"""Marquage rétroactif des photos d'articles publiés (signature Bobo News v1).

Même rendu que le Worker (src/media/photo-branding.ts) : pastilles de
apps/worker/brand-assets, mêmes positions (src/media/brand-layout.ts). Exécuté
hors Worker pour ne consommer aucune transformation Cloudflare Images.

- La photo d'origine n'est ni modifiée ni supprimée : la déclinaison marquée
  est rangée à côté (articles/<id>/branded-v1-<rubrique>-<hash>.webp).
- Seuls image_url / featured_image_url changent, et seulement si l'image n'a
  pas changé entre-temps (mise à jour conditionnelle) ; dates, URL et textes
  intacts.
- Les visuels éditoriaux (SVG) sont laissés au Worker, qui les régénère.

Variables : CF_ACCOUNT_ID, D1_DATABASE_ID, R2_BUCKET, MEDIA_PUBLIC_URL ;
l'authentification de l'API Cloudflare est fournie par l'environnement
(CLOUDFLARE_API_TOKEN, sinon en-tête injecté par le proxy).

    python3 scripts/brand-existing-photos.py [--limit N] [--dry-run]
"""
import argparse
import hashlib
import io
import json
import os
import sys
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "apps/worker/brand-assets"
VERSION = "v1"
WIDTH, HEIGHT = 1200, 675
LAYOUT = {"logoLeft": 26, "logoTop": 30, "categoryRight": 26, "categoryTop": 37}
ALIASES = {
    "france": "france", "international": "international", "monde": "international", "politique": "politique",
    "tech": "tech", "technologie": "tech", "technologies": "tech", "numerique": "tech", "sport": "sport", "sports": "sport",
    "science": "science", "sciences": "science", "culture": "culture", "economie": "economie", "eco": "economie",
    "societe": "societe", "sante": "sante", "environnement": "environnement", "planete": "environnement",
}

ACCOUNT = os.environ.get("CF_ACCOUNT_ID", "")
DATABASE = os.environ.get("D1_DATABASE_ID", "")
BUCKET = os.environ.get("R2_BUCKET", "bobonews-media")
PUBLIC = os.environ.get("MEDIA_PUBLIC_URL", "").rstrip("/")
API = "https://api.cloudflare.com/client/v4"
SESSION = requests.Session()
SESSION.headers["authorization"] = f"Bearer {os.environ.get('CLOUDFLARE_API_TOKEN', 'injected-by-proxy')}"


def slug_of(category):
    import unicodedata
    key = unicodedata.normalize("NFD", category or "")
    key = "".join(c for c in key if unicodedata.category(c) != "Mn").lower().strip()
    return ALIASES.get(key, "actualite")


def sql_literal(value):
    if value is None:
        return "NULL"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def d1(sql, params=None):
    for attempt in range(5):
        response = SESSION.post(f"{API}/accounts/{ACCOUNT}/d1/database/{DATABASE}/query", json={"sql": sql, **({"params": params} if params else {})}, timeout=60)
        if response.status_code == 429 or response.status_code >= 500:
            print("D1", response.status_code, response.text[:200], file=sys.stderr)
            time.sleep(5 * (attempt + 1))
            continue
        body = response.json()
        if not body.get("success"):
            raise RuntimeError(body.get("errors"))
        return body["result"]
    raise RuntimeError("D1_UNAVAILABLE")


NEEDS = f"""a.status = 'published' AND a.image_url IS NOT NULL AND TRIM(a.image_url) != ''
  AND (b.article_id IS NULL OR b.version != '{VERSION}' OR b.branded_url IS NULL OR b.branded_url != a.image_url OR COALESCE(b.category, '') != COALESCE(a.category, ''))
  AND COALESCE(m.original_provider, '') != 'bobo-editorial' AND COALESCE(a.image_kind, '') != 'editorial'"""


def compose(original: bytes, slug: str, logo: Image.Image, badges: dict) -> bytes:
    image = Image.open(io.BytesIO(original))
    image = ImageOps.exif_transpose(image).convert("RGBA")
    if image.size != (WIDTH, HEIGHT):
        image = ImageOps.fit(image, (WIDTH, HEIGHT), Image.LANCZOS, centering=(0.5, 0.4))
    badge = badges[slug]
    image.alpha_composite(logo, (LAYOUT["logoLeft"], LAYOUT["logoTop"]))
    image.alpha_composite(badge, (WIDTH - LAYOUT["categoryRight"] - badge.width, LAYOUT["categoryTop"]))
    out = io.BytesIO()
    image.convert("RGB").save(out, "WEBP", quality=86, method=5)
    return out.getvalue()


def process(row, logo, badges, dry_run):
    original_url = row["b_original"] if row["image_url"] == row["b_branded"] and row["b_original"] else (row["public_url_article"] or row["image_url"])
    slug = slug_of(row["category"])
    try:
        response = SESSION.get(original_url, timeout=30) if not original_url.startswith(PUBLIC) else requests.get(original_url, timeout=30)
        if response.status_code != 200:
            return {"id": row["id"], "error": f"ORIGINAL_HTTP_{response.status_code}"}
        branded = compose(response.content, slug, logo, badges)
        key = f"articles/{row['id']}/branded-{VERSION}-{slug}-{hashlib.sha256(original_url.encode()).hexdigest()[:16]}.webp"
        if not dry_run:
            for attempt in range(5):
                put = SESSION.put(f"{API}/accounts/{ACCOUNT}/r2/buckets/{BUCKET}/objects/{urllib.parse.quote(key, safe='/')}", data=branded, headers={"content-type": "image/webp"}, timeout=60)
                if put.status_code == 200:
                    break
                time.sleep(5 * (attempt + 1))
            else:
                return {"id": row["id"], "error": f"R2_PUT_{put.status_code}"}
        return {"id": row["id"], "row": row, "key": key, "url": f"{PUBLIC}/{key}", "original": original_url, "slug": slug}
    except Exception as error:  # noqa: BLE001 — on consigne et on continue
        return {"id": row["id"], "error": str(error)[:200]}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--batch", type=int, default=40)
    args = parser.parse_args()
    if not (ACCOUNT and DATABASE and PUBLIC):
        sys.exit("CF_ACCOUNT_ID, D1_DATABASE_ID et MEDIA_PUBLIC_URL sont requis")
    logo = Image.open(ASSETS / "logo.png").convert("RGBA")
    badges = {path.stem[4:]: Image.open(path).convert("RGBA") for path in ASSETS.glob("cat-*.png")}
    cursor, done, failed = 0, 0, []
    while True:
        t0 = time.time()
        rows = d1(f"""SELECT a.id, a.category, a.image_url, m.public_url_article, b.original_url AS b_original, b.branded_url AS b_branded
            FROM article_drafts a LEFT JOIN media_assets m ON m.id = a.featured_image_media_id LEFT JOIN photo_branding b ON b.article_id = a.id
            WHERE {NEEDS} AND a.id > ? ORDER BY a.id LIMIT ?""", [cursor, args.batch])[0]["results"]
        if not rows:
            break
        cursor = rows[-1]["id"]
        t1 = time.time()
        with ThreadPoolExecutor(8) as pool:
            results = list(pool.map(lambda r: process(r, logo, badges, args.dry_run), rows))
        t2 = time.time()
        statements = []
        for result in results:
            if "error" in result:
                failed.append(result)
                continue
            row = result["row"]
            statements.append(f"UPDATE article_drafts SET image_url = {sql_literal(result['url'])}, featured_image_url = {sql_literal(result['url'])} WHERE id = {int(row['id'])} AND image_url = {sql_literal(row['image_url'])}")
            # N'enregistre la déclinaison que si l'article pointe bien dessus.
            statements.append(f"""INSERT INTO photo_branding (article_id, media_id, category, category_slug, version, original_url, branded_url, branded_key, kind, renderer, state, attempts, error, branded_at)
                SELECT a.id, a.featured_image_media_id, a.category, {sql_literal(result['slug'])}, '{VERSION}', {sql_literal(result['original'])}, {sql_literal(result['url'])}, {sql_literal(result['key'])}, 'photo', 'pillow-offline', 'done', 0, NULL, CURRENT_TIMESTAMP
                FROM article_drafts a WHERE a.id = {int(row['id'])} AND a.image_url = {sql_literal(result['url'])}
                ON CONFLICT(article_id) DO UPDATE SET media_id = excluded.media_id, category = excluded.category, category_slug = excluded.category_slug, version = excluded.version,
                  original_url = excluded.original_url, branded_url = excluded.branded_url, branded_key = excluded.branded_key, kind = excluded.kind, renderer = excluded.renderer,
                  state = 'done', attempts = 0, error = NULL, branded_at = CURRENT_TIMESTAMP""")
            done += 1
        if statements and not args.dry_run:
            d1(";\n".join(statements))
        print(json.dumps({"cursor": cursor, "branded": done, "failed": len(failed), "s": [round(t1 - t0, 1), round(t2 - t1, 1), round(time.time() - t2, 1)]}), flush=True)
        if args.limit and done >= args.limit:
            break
    print(json.dumps({"branded": done, "failed": failed}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
