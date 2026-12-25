"""Génère la mention de transparence posée sur les illustrations générées.

    python3 scripts/generate-ai-label.py

Écrit apps/worker/src/media/illustration/ai-mention.generated.ts (deux formats :
une ligne pour le 16:9, deux lignes pour les formats verticaux).
"""
import base64
import importlib.util
import io
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("brand", ROOT / "scripts/generate-brand-assets.py")
brand = importlib.util.module_from_spec(spec)
spec.loader.exec_module(brand)

LINES = ["Illustration générée par intelligence artificielle", "Bobo News"]


def label(lines: list[str], size: int, height: int) -> dict:
    font = brand.ImageFont.truetype(brand.FONT_BOLD, size * brand.SCALE)
    width = round(max(font.getlength(line) for line in lines)) // brand.SCALE + 2 * 20
    image, pad = brand.pill(width, height, brand.NAVY, 215, 60)
    draw = brand.ImageDraw.Draw(image)
    step = height * brand.SCALE / (len(lines) + (0.5 if len(lines) > 1 else 0))
    first = pad + (height * brand.SCALE - step * len(lines)) / 2
    for index, line in enumerate(lines):
        draw.text((image.width / 2, first + step * (index + 0.5)), line, font=font, fill=brand.WHITE, anchor="mm")
    final = image.resize((image.width // brand.SCALE, image.height // brand.SCALE), brand.Image.LANCZOS)
    buffer = io.BytesIO()
    final.save(buffer, "PNG", optimize=True)
    return {"width": final.width, "height": final.height, "png": base64.b64encode(buffer.getvalue()).decode()}


one, two = label([" — ".join(LINES)], 18, 36), label(LINES, 26, 92)
rows = "\n".join(f'export const {name} = {{ width: {item["width"]}, height: {item["height"]}, png: "{item["png"]}" }} as const;' for name, item in [("AI_MENTION_LINE", one), ("AI_MENTION_BLOCK", two)])
target = ROOT / "apps/worker/src/media/illustration/ai-mention.generated.ts"
target.write_text(f"// Fichier généré par scripts/generate-ai-label.py (Pillow, police Inter, licence OFL) — ne pas modifier à la main.\n// « {' — '.join(LINES)} »\n{rows}\n", encoding="utf-8")
print(target, one["width"], one["height"], two["width"], two["height"])
