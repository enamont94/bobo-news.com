"""Archive complète des vidéos YouTube des chaînes podcasts (yt-dlp, sans clé d'API).

Chaque vidéo : id, titre (t), durée en secondes (d), vues YouTube (v).

Lit apps/web/src/data/podcast-channels.json et écrit
apps/web/src/data/podcasts.generated.json : { channelId: { videos: [...], shorts: [...] },
"playlist:<id>": { videos: [...] } }.
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHANNELS = ROOT / "apps/web/src/data/podcast-channels.json"
OUTPUT = ROOT / "apps/web/src/data/podcasts.generated.json"


def list_tab(channel_id: str, tab: str):
    return list_url(f"https://www.youtube.com/channel/{channel_id}/{tab}")


def list_url(url: str):
    result = subprocess.run(
        ["yt-dlp", "--flat-playlist", "--extractor-args", "youtube:lang=fr", "-J", url],
        capture_output=True, text=True, timeout=300,
    )
    if result.returncode != 0 or not result.stdout.strip():
        return None
    data = json.loads(result.stdout) or {}
    return [
        {"id": e["id"], "t": e.get("title"), "d": e.get("duration"), "v": e.get("view_count")}
        for e in (data.get("entries") or []) if e and e.get("id")
    ]


def main():
    previous = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    archive = {}
    config = json.loads(CHANNELS.read_text())
    for channel in config["channels"]:
        cid = channel["id"]
        entry = {}
        for tab in ("videos", "shorts"):
            items = list_tab(cid, tab)
            # En cas d'échec ponctuel de YouTube, on garde l'archive précédente.
            entry[tab] = items if items is not None else previous.get(cid, {}).get(tab, [])
        archive[cid] = entry
        print(f"{channel['name']} ({cid}) : {len(entry['videos'])} vidéos, {len(entry['shorts'])} shorts", file=sys.stderr)
    for playlist in config.get("playlists", []):
        key = f"playlist:{playlist['id']}"
        items = list_url(f"https://www.youtube.com/playlist?list={playlist['id']}")
        archive[key] = {"videos": items if items is not None else previous.get(key, {}).get("videos", [])}
        print(f"{playlist['name']} ({key}) : {len(archive[key]['videos'])} vidéos", file=sys.stderr)
    OUTPUT.write_text(json.dumps(archive, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
