"""Récupère l'identité visuelle d'un annonceur (polices, couleurs, logo, images, captures).

Usage : python3 scripts/fetch-advertiser-assets.py https://bobo-prod.com docs/advertisers/bobo-prod
"""
import collections
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"


def get(url, binary=False):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "fr-FR"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read()
        return (data, resp.headers.get("content-type", "")) if binary else data.decode("utf-8", "ignore")


def main(site, out_dir):
    out = Path(out_dir)
    (out / "images").mkdir(parents=True, exist_ok=True)
    html = get(site)
    (out / "home.html").write_text(html)

    css_urls = [urllib.parse.urljoin(site, h) for h in re.findall(r'<link[^>]+rel=["\']stylesheet["\'][^>]+href=["\']([^"\']+)', html)]
    css_urls += [urllib.parse.urljoin(site, h) for h in re.findall(r'<link[^>]+href=["\']([^"\']+\.css[^"\']*)["\'][^>]*rel=["\']stylesheet', html)]
    css = "\n".join(re.findall(r"<style[^>]*>(.*?)</style>", html, re.S))
    for url in dict.fromkeys(css_urls):
        try:
            css += "\n" + get(url)
        except Exception as error:  # noqa: BLE001
            print("css KO", url, error)

    fonts = collections.Counter(f.strip().strip("'\"") for decl in re.findall(r"font-family\s*:\s*([^;}{]+)", css + html) for f in [decl.split(",")[0]])
    font_files = sorted(set(re.findall(r"url\(([^)]+\.(?:woff2?|ttf|otf)[^)]*)\)", css)))
    google = sorted(set(re.findall(r"https://fonts\.googleapis\.com/[^\"' )]+", html + css)))
    colors = collections.Counter(c.lower() for c in re.findall(r"#[0-9a-fA-F]{6}\b", css))
    variables = sorted(set(re.findall(r"(--[\w-]*(?:color|primary|accent|secondary|base|contrast)[\w-]*)\s*:\s*([^;]+);", css)))[:60]

    images = []
    for tag in re.findall(r"<img[^>]+>", html):
        src = re.search(r'\s(?:data-src|src)=["\']([^"\']+)', tag)
        if not src or src.group(1).startswith("data:"):
            continue
        alt = re.search(r'alt=["\']([^"\']*)', tag)
        cls = re.search(r'class=["\']([^"\']*)', tag)
        images.append({"url": urllib.parse.urljoin(site, src.group(1)), "alt": alt.group(1) if alt else "", "class": cls.group(1) if cls else ""})
    for bg in re.findall(r"background(?:-image)?\s*:[^;]*url\(['\"]?([^'\")]+)", html + css):
        if not bg.startswith("data:"):
            images.append({"url": urllib.parse.urljoin(site, bg), "alt": "background", "class": ""})
    for rel in ("icon", "apple-touch-icon", "og:image"):
        for m in re.findall(r'<(?:link|meta)[^>]+(?:rel|property)=["\'][^"\']*' + re.escape(rel) + r'[^"\']*["\'][^>]+(?:href|content)=["\']([^"\']+)', html):
            images.append({"url": urllib.parse.urljoin(site, m), "alt": rel, "class": ""})

    saved = []
    seen = set()
    for index, image in enumerate(images):
        if image["url"] in seen or len(saved) >= 40:
            continue
        seen.add(image["url"])
        try:
            data, ctype = get(image["url"], binary=True)
        except Exception as error:  # noqa: BLE001
            print("img KO", image["url"], error)
            continue
        ext = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg", "image/gif": "gif", "image/x-icon": "ico", "image/vnd.microsoft.icon": "ico"}.get(ctype.split(";")[0], "bin")
        name = re.sub(r"[^a-z0-9]+", "-", Path(urllib.parse.urlparse(image["url"]).path).stem.lower())[:50] or f"image-{index}"
        path = out / "images" / f"{index:02d}-{name}.{ext}"
        path.write_bytes(data)
        saved.append({**image, "file": str(path), "bytes": len(data), "type": ctype})

    report = {
        "site": site,
        "fonts": fonts.most_common(15),
        "font_files": font_files[:20],
        "google_fonts": google,
        "colors": colors.most_common(25),
        "css_variables": variables,
        "images": saved,
    }
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(json.dumps({k: v for k, v in report.items() if k != "images"}, ensure_ascii=False, indent=1))
    for item in saved:
        print("IMG", item["bytes"], item["type"], item["alt"][:40], "|", item["class"][:40], "|", item["file"])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
