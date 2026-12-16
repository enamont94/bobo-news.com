"""Synchronise les dernières publications Instagram de @bobonewscom sans clé d'API.

Récupère les publications publiques depuis https://www.instagram.com/bobonewscom/,
télécharge des aperçus locaux durables dans apps/web/public/instagram/ (pour ne
jamais dépendre d'URLs CDN Instagram qui expirent) et met à jour
apps/web/src/data/instagram-posts.generated.json en conservant l'historique.
"""
from __future__ import annotations

import html
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "apps/web/src/data/instagram-posts.generated.json"
PUBLIC_DIR = ROOT / "apps/web/public/instagram"
USERNAME = "bobonewscom"
PROFILE_URL = f"https://www.instagram.com/{USERNAME}/"
GOOGLEBOT_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
MAX_ARCHIVE_POSTS = 24


def pk_to_shortcode(pk: str | int) -> str:
    n = int(str(pk).split("_")[0])
    chars: list[str] = []
    while n > 0:
        chars.append(ALPHABET[n % 64])
        n //= 64
    return "".join(reversed(chars))


def pick_candidate_url(image_versions: dict | None) -> str | None:
    candidates = (image_versions or {}).get("candidates") or []
    if not candidates:
        return None
    # Privilégie un format net et léger (~640–720 px de large) pour un chargement rapide.
    for target in (720, 640, 1080):
        for c in candidates:
            if c.get("width") == target and c.get("url"):
                return c["url"]
    return candidates[0].get("url")


def clean_title(caption: str) -> str:
    for raw_line in caption.splitlines():
        line = re.sub(r"\s+", " ", raw_line).strip()
        if line and not line.startswith("#"):
            return line[:160]
    return "Publication Bobo News"


def download_file(url: str, dest: Path) -> bool:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=20) as response:
            data = response.read()
        if len(data) < 1024:
            return False
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        return True
    except Exception as exc:
        print(f"Téléchargement impossible ({dest.name}): {exc}", file=sys.stderr)
        return False


def extract_profile_data(body: str) -> tuple[int | None, str | None, list[dict]]:
    desc_match = re.search(r'property="og:description"\s+content="([^"]*)"', body)
    total_posts: int | None = None
    if desc_match:
        desc = html.unescape(desc_match.group(1))
        count_match = re.search(r"([\d\s,.]+)\s+Posts?", desc, re.IGNORECASE)
        if count_match:
            digits = re.sub(r"[^\d]", "", count_match.group(1))
            if digits:
                total_posts = int(digits)

    avatar_match = re.search(r'property="og:image"\s+content="([^"]*)"', body)
    avatar_url = html.unescape(avatar_match.group(1)) if avatar_match else None

    posts: list[dict] = []
    seen_pks: set[str] = set()

    def walk(obj: object) -> None:
        if isinstance(obj, dict):
            if "image_versions2" in obj and "pk" in obj:
                pk = str(obj["pk"]).split("_")[0]
                if pk.isdigit() and pk not in seen_pks:
                    seen_pks.add(pk)
                    posts.append(obj)
                return
            for value in obj.values():
                walk(value)
        elif isinstance(obj, list):
            for value in obj:
                walk(value)

    for script in re.findall(r'<script type="application/json"[^>]*>(.*?)</script>', body, re.S):
        if "image_versions2" not in script:
            continue
        try:
            walk(json.loads(script))
        except Exception:
            continue

    return total_posts, avatar_url, posts


def main() -> int:
    previous = json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
    req = urllib.request.Request(PROFILE_URL, headers={"User-Agent": GOOGLEBOT_UA})
    try:
        with urllib.request.urlopen(req, timeout=25) as response:
            body = response.read().decode("utf-8", "ignore")
    except Exception as exc:
        print(f"Impossible de joindre Instagram : {exc}", file=sys.stderr)
        return 0 if previous.get("posts") else 1

    total_posts, avatar_url, raw_posts = extract_profile_data(body)
    if not raw_posts:
        print("Aucune publication extraite ; archive précédente conservée.", file=sys.stderr)
        return 0 if previous.get("posts") else 1

    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    avatar_local = "/instagram/avatar.jpg"
    if avatar_url:
        download_file(avatar_url, PUBLIC_DIR / "avatar.jpg")

    fresh_posts: list[dict] = []
    for item in raw_posts:
        pk = str(item["pk"]).split("_")[0]
        shortcode = pk_to_shortcode(pk)
        caption = ((item.get("caption") or {}).get("text") or "").strip()
        image_url = pick_candidate_url(item.get("image_versions2"))
        local_file = PUBLIC_DIR / f"{shortcode}.jpg"
        has_local = local_file.exists()
        if image_url and not has_local:
            has_local = download_file(image_url, local_file)
        if not has_local:
            continue
        carousel_media = item.get("carousel_media") or []
        media_type = item.get("media_type")
        kind = "video" if media_type == 2 else ("carousel" if len(carousel_media) > 1 or media_type == 8 else "image")
        fresh_posts.append({
            "id": pk,
            "shortcode": shortcode,
            "permalink": f"https://www.instagram.com/p/{shortcode}/",
            "image": f"/instagram/{shortcode}.jpg",
            "title": clean_title(caption),
            "caption": caption[:600],
            "kind": kind,
            "slideCount": len(carousel_media) if len(carousel_media) > 1 else 1,
        })

    # Conserve les anciens posts archivés derrière les nouveaux (sans doublons).
    seen = {p["shortcode"] for p in fresh_posts}
    merged = fresh_posts + [
        p for p in previous.get("posts", [])
        if p.get("shortcode") not in seen and (PUBLIC_DIR / f"{p.get('shortcode')}.jpg").exists()
    ]
    merged = merged[:MAX_ARCHIVE_POSTS]

    payload = {
        "username": USERNAME,
        "profileUrl": PROFILE_URL,
        "avatar": avatar_local if (PUBLIC_DIR / "avatar.jpg").exists() else previous.get("avatar", "/logo-mark.png"),
        "totalPosts": total_posts or previous.get("totalPosts") or len(merged),
        "posts": merged,
    }
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"@{USERNAME} : {len(merged)} publications synchronisées (total profil : {payload['totalPosts']})", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
