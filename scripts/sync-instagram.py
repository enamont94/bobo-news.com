"""Synchronise uniquement les vidéos (Reels) Instagram de @bobonewscom sans clé d'API.

Récupère les Reels publics depuis https://www.instagram.com/bobonewscom/reels/,
télécharge leurs couvertures verticales 9:16 dans apps/web/public/instagram/
(pour ne jamais dépendre d'URLs CDN Instagram qui expirent) et met à jour
apps/web/src/data/instagram-posts.generated.json.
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
REELS_URL = f"https://www.instagram.com/{USERNAME}/reels/"
GOOGLEBOT_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
MAX_ARCHIVE_VIDEOS = 24
KEEP_STATIC_FILES = {"avatar.jpg", "iphone-frame.png"}


def pk_to_shortcode(pk: str | int) -> str:
    n = int(str(pk).split("_")[0])
    chars: list[str] = []
    while n > 0:
        chars.append(ALPHABET[n % 64])
        n //= 64
    return "".join(reversed(chars))


def pick_vertical_candidate_url(image_versions: dict | None) -> str | None:
    candidates = (image_versions or {}).get("candidates") or []
    if not candidates:
        return None
    vertical = [c for c in candidates if (c.get("height") or 0) > (c.get("width") or 0) and c.get("url")]
    pool = vertical if vertical else [c for c in candidates if c.get("url")]
    for target in (640, 720, 480, 1080):
        for c in pool:
            if c.get("width") == target:
                return c["url"]
    return pool[0].get("url") if pool else None


def clean_title(caption: str) -> str:
    for raw_line in caption.splitlines():
        line = re.sub(r"\s+", " ", raw_line).strip()
        if line and not line.startswith("#"):
            return line[:160]
    return "Vidéo Bobo News"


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


def extract_reels_data(body: str) -> tuple[str | None, list[dict]]:
    avatar_match = re.search(r'property="og:image"\s+content="([^"]*)"', body)
    avatar_url = html.unescape(avatar_match.group(1)) if avatar_match else None

    videos: list[dict] = []
    seen_pks: set[str] = set()

    def walk(obj: object) -> None:
        if isinstance(obj, dict):
            is_video = obj.get("media_type") == 2 or obj.get("product_type") == "clips"
            if is_video and "image_versions2" in obj and "pk" in obj:
                pk = str(obj["pk"]).split("_")[0]
                if pk.isdigit() and pk not in seen_pks:
                    seen_pks.add(pk)
                    videos.append(obj)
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

    return avatar_url, videos


def main() -> int:
    previous = json.loads(OUTPUT.read_text(encoding="utf-8")) if OUTPUT.exists() else {}
    req = urllib.request.Request(REELS_URL, headers={"User-Agent": GOOGLEBOT_UA})
    try:
        with urllib.request.urlopen(req, timeout=25) as response:
            body = response.read().decode("utf-8", "ignore")
    except Exception as exc:
        print(f"Impossible de joindre Instagram Reels : {exc}", file=sys.stderr)
        return 0 if previous.get("posts") else 1

    avatar_url, raw_videos = extract_reels_data(body)
    if not raw_videos:
        print("Aucune vidéo extraite ; archive précédente conservée.", file=sys.stderr)
        return 0 if previous.get("posts") else 1

    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    avatar_local = "/instagram/avatar.jpg"
    if avatar_url and not (PUBLIC_DIR / "avatar.jpg").exists():
        download_file(avatar_url, PUBLIC_DIR / "avatar.jpg")

    fresh_videos: list[dict] = []
    for item in raw_videos:
        pk = str(item["pk"]).split("_")[0]
        shortcode = pk_to_shortcode(pk)
        caption = ((item.get("caption") or {}).get("text") or "").strip()
        image_url = pick_vertical_candidate_url(item.get("image_versions2"))
        local_file = PUBLIC_DIR / f"{shortcode}.jpg"
        has_local = local_file.exists()
        if image_url and not has_local:
            has_local = download_file(image_url, local_file)
        if not has_local:
            continue
        fresh_videos.append({
            "id": pk,
            "shortcode": shortcode,
            "permalink": f"https://www.instagram.com/reel/{shortcode}/",
            "image": f"/instagram/{shortcode}.jpg",
            "title": clean_title(caption),
            "caption": caption[:600],
            "kind": "video",
            "slideCount": 1,
        })

    # Conserve uniquement les vidéos précédemment archivées derrière les nouvelles, triées par date (pk décroissant).
    seen = {v["shortcode"] for v in fresh_videos}
    merged = fresh_videos + [
        p for p in previous.get("posts", [])
        if p.get("kind") == "video"
        and p.get("shortcode") not in seen
        and (PUBLIC_DIR / f"{p.get('shortcode')}.jpg").exists()
    ]
    merged.sort(key=lambda item: int(str(item.get("id", "0")).split("_")[0] or "0"), reverse=True)
    merged = merged[:MAX_ARCHIVE_VIDEOS]

    # Supprime les anciennes miniatures qui ne sont plus dans la liste des vidéos.
    active_files = KEEP_STATIC_FILES | {f"{p['shortcode']}.jpg" for p in merged}
    for file in PUBLIC_DIR.glob("*.jpg"):
        if file.name not in active_files:
            file.unlink(missing_ok=True)

    payload = {
        "username": USERNAME,
        "profileUrl": REELS_URL,
        "avatar": avatar_local if (PUBLIC_DIR / "avatar.jpg").exists() else previous.get("avatar", "/logo-mark.png"),
        "totalPosts": len(merged),
        "posts": merged,
    }
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"@{USERNAME}/reels : {len(merged)} vidéos synchronisées", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
