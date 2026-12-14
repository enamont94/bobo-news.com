"""Génère les pastilles de la signature graphique Bobo News (logo + rubriques).

Rendu déterministe avec Pillow et la police Inter (licence SIL OFL), sans IA ni
service payant. Les PNG transparents sont posés par le Worker sur chaque photo
1200×675 : logo en haut à gauche, rubrique en haut à droite.

    python3 scripts/generate-brand-assets.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps/worker/brand-assets"
LOGO = ROOT / "apps/web/public/logo-mark.png"
FONT_BOLD = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
FONT_BLACK = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"

NAVY = (6, 26, 84)        # bleu nuit de la charte
BLUE = (29, 78, 216)      # bleu Bobo News (#1d4ed8)
WHITE = (255, 255, 255)
SCALE = 3                 # suréchantillonnage pour des bords nets

# Registre officiel (packages/categories/src/registry.ts) + pastille neutre « Actualité ».
# Garder synchronisé : tests/brand-badges.test.ts vérifie qu'aucune catégorie ne manque.
CATEGORIES = {
    "france": "France", "international": "International", "politique": "Politique", "economie": "Économie",
    "societe": "Société", "faits-divers": "Faits divers", "justice": "Justice", "sport": "Sport",
    "culture": "Culture", "divertissement": "Divertissement", "technologie": "Technologie", "science": "Science",
    "sante": "Santé", "environnement": "Environnement", "lifestyle": "Lifestyle", "actualite": "Actualité",
}


def pill(width: int, height: int, fill, alpha: int, border_alpha: int) -> Image.Image:
    """Pastille arrondie avec ombre portée douce (lisible sur tout fond)."""
    pad = 10 * SCALE
    w, h = width * SCALE, height * SCALE
    canvas = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((pad, pad + 3 * SCALE, pad + w, pad + h + 3 * SCALE), radius=h // 2, fill=(0, 0, 0, 110))
    canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(6 * SCALE)))
    body = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(body).rounded_rectangle((pad, pad, pad + w, pad + h), radius=h // 2, fill=(*fill, alpha), outline=(255, 255, 255, border_alpha), width=2 * SCALE)
    return Image.alpha_composite(canvas, body), pad


def finish(image: Image.Image, name: str):
    final = image.resize((image.width // SCALE, image.height // SCALE), Image.LANCZOS)
    final.save(OUT / name, optimize=True)
    print(name, final.size)


def logo_badge():
    height = 66
    font = ImageFont.truetype(FONT_BLACK, 29 * SCALE)
    text = "Bobo-News.com"
    text_w = font.getbbox(text)[2]
    mark = Image.open(LOGO).convert("RGBA")
    mark_h = 52 * SCALE
    mark = mark.resize((round(mark.width * mark_h / mark.height), mark_h), Image.LANCZOS)
    width = (8 * SCALE + mark.width + 12 * SCALE + text_w + 24 * SCALE) // SCALE
    image, pad = pill(width, height, NAVY, 225, 70)
    image.alpha_composite(mark, (pad + 8 * SCALE, pad + (height * SCALE - mark_h) // 2))
    draw = ImageDraw.Draw(image)
    x = pad + 8 * SCALE + mark.width + 12 * SCALE
    top = font.getbbox(text)[1]
    draw.text((x, pad + (height * SCALE - (font.getbbox(text)[3] - top)) // 2 - top), text, font=font, fill=WHITE)
    finish(image, "logo.png")


def category_badge(slug: str, label: str):
    height = 52
    font = ImageFont.truetype(FONT_BOLD, 22 * SCALE)
    text = label.upper()
    spacing = 2.2 * SCALE
    widths = [font.getlength(ch) for ch in text]
    text_w = sum(widths) + spacing * (len(text) - 1)
    width = round((text_w + 2 * 24 * SCALE) / SCALE)
    image, pad = pill(width, height, BLUE, 240, 90)
    draw = ImageDraw.Draw(image)
    bbox = font.getbbox("ÉA")
    y = pad + (height * SCALE - (bbox[3] - bbox[1])) // 2 - bbox[1] + SCALE
    x = pad + (width * SCALE - text_w) / 2
    for ch, w in zip(text, widths):
        draw.text((x, y), ch, font=font, fill=WHITE)
        x += w + spacing
    finish(image, f"cat-{slug}.png")


def write_module():
    """Embarque les pastilles dans le Worker (base64) : aucun appel réseau."""
    import base64
    from PIL import Image as _I
    lines = ["// Fichier généré par scripts/generate-brand-assets.py — ne pas modifier à la main.",
             "// Pastilles de la signature graphique Bobo News (PNG transparents, police Inter, licence OFL).",
             "export type BrandBadge = { png: string; width: number; height: number };", ""]
    def entry(name):
        path = OUT / name
        w, h = _I.open(path).size
        return f'{{ png: "{base64.b64encode(path.read_bytes()).decode()}", width: {w}, height: {h} }}'
    lines.append(f"export const BRAND_LOGO_BADGE: BrandBadge = {entry('logo.png')};")
    lines.append("export const BRAND_CATEGORY_LABELS: Record<string, string> = " + repr(CATEGORIES).replace("'", '"') + ";")
    lines.append("export const BRAND_CATEGORY_BADGES: Record<string, BrandBadge> = {")
    for slug in CATEGORIES:
        lines.append(f"  \"{slug}\": {entry(f'cat-{slug}.png')},")
    lines.append("};")
    (ROOT / "apps/worker/src/media/brand-assets.generated.ts").write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    logo_badge()
    for slug, label in CATEGORIES.items():
        category_badge(slug, label)
    write_module()
