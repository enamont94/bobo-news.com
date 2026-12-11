"""Planche-contact des N articles les plus récents (contrôle visuel des images).
Usage : python3 contact-sheet.py <sortie_dossier> [N] [publiés_après_ISO]
Télécharge l'image servie de chaque article (telle que les lecteurs la voient),
produit sheet-<k>.jpg (6 vignettes par planche, légendées) et articles.json."""
import io, json, sys, textwrap, urllib.request
from PIL import Image, ImageDraw, ImageFont

WORKER = "https://bobonews-automation.nessimrami123.workers.dev"
out = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 30
after = sys.argv[3] if len(sys.argv) > 3 else ""
items = json.load(urllib.request.urlopen(f"{WORKER}/articles?limit=500&summary=1", timeout=60))
items = [x for x in items if (x.get("published_at") or x.get("publishedAt") or "") >= after][:n]
font = ImageFont.load_default(size=15) if hasattr(ImageFont, "load_default") else None
cards, meta = [], []
for x in items:
    url = x.get("image_url") or x.get("imageUrl") or ""
    full = url if url.startswith("http") else f"{WORKER}{url}"
    entry = {"title": x.get("title"), "slug": x.get("slug"), "category": x.get("category"), "published_at": x.get("published_at") or x.get("publishedAt"),
             "image_url": url, "image_kind": x.get("image_kind") or x.get("imageKind"), "image_credit": x.get("image_credit") or x.get("imageCredit"),
             "image_source": x.get("image_source") or x.get("imageSource")}
    try:
        raw = urllib.request.urlopen(urllib.request.Request(full, headers={"User-Agent": "Mozilla/5.0 (Validation)"}), timeout=60)
        entry["content_type"] = raw.headers.get("content-type"); data = raw.read(); entry["bytes"] = len(data)
        img = Image.open(io.BytesIO(data)).convert("RGB"); entry["size"] = img.size
        img.thumbnail((600, 338))
    except Exception as error:  # noqa: BLE001
        entry["error"] = str(error)[:200]; img = Image.new("RGB", (600, 338), (200, 0, 0))
    card = Image.new("RGB", (600, 338 + 110), "white"); card.paste(img, (0, 0))
    d = ImageDraw.Draw(card)
    caption = f"[{entry['category']}] {entry['image_kind']} | {entry.get('size')} {entry.get('bytes', 0)//1024} Ko\n" + "\n".join(textwrap.wrap(str(entry["title"]), 70)[:2]) + f"\n© {str(entry['image_credit'])[:80]}"
    d.multiline_text((6, 342), caption, fill="black", font=font, spacing=4)
    cards.append(card); meta.append(entry)
for k in range(0, len(cards), 6):
    sheet = Image.new("RGB", (1220, 3 * 458), (235, 235, 235))
    for i, card in enumerate(cards[k:k + 6]):
        sheet.paste(card, (10 + (i % 2) * 605, 5 + (i // 2) * 458))
    sheet.save(f"{out}/sheet-{k // 6 + 1}.jpg", quality=80)
json.dump(meta, open(f"{out}/articles.json", "w"), ensure_ascii=False, indent=1)
print(f"{len(meta)} articles, {sum(1 for m in meta if 'error' in m)} images en erreur")
