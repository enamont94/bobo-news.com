"""Peuple une D1 LOCALE (fichier SQLite de wrangler dev) avec N articles publiés réalistes.
Usage : python3 seed.py <fichier.sqlite> <nombre_total_publiés>
Ajoute ce qui manque pour atteindre le total (10 000 -> 50 000 -> 100 000) ; 20 % de
brouillons non publiés en plus ; 5 % des publiés dans la table `articles`.
Ne touche jamais la production."""
import random
import sqlite3
import sys
import uuid
import datetime as dt

path, target = sys.argv[1], int(sys.argv[2])
db = sqlite3.connect(path, timeout=60)
random.seed(target)
CATS = ["France", "International", "Tech", "Sport", "Politique", "Science", "Culture"]
WORDS = ("retraites budget élections climat football rugby tennis intelligence artificielle santé hôpital école "
         "université énergie nucléaire solaire Paris Lyon Marseille Europe Ukraine Chine États-Unis cinéma musique "
         "festival exposition économie inflation emploi justice police sécurité transport SNCF aéroport agriculture "
         "vin océan espace fusée vaccin recherche découverte entreprise startup banque bourse logement").split()

draft_cols = {r[1] for r in db.execute("PRAGMA table_info(article_drafts)")}
art_cols = {r[1] for r in db.execute("PRAGMA table_info(articles)")}
have = db.execute("SELECT COUNT(*) FROM article_drafts WHERE status='published'").fetchone()[0] + db.execute("SELECT COUNT(*) FROM articles WHERE status='published'").fetchone()[0]
start_id = (db.execute("SELECT COALESCE(MAX(id),0) FROM article_drafts").fetchone()[0] or 0) + 1
need = max(0, target - have)
print(f"déjà {have} publiés, ajout de {need}")
base = dt.datetime(2023, 1, 1)
content = ("Paragraphe de test. " * 300)[:5400]

def row(i, published):
    title = " ".join(random.choice(WORDS) for _ in range(7)).capitalize() + f" n°{i}"
    when = (base + dt.timedelta(minutes=i * 15)).strftime("%Y-%m-%d %H:%M:%S")
    return {
        "title": title, "slug": f"article-test-{i}", "excerpt": " ".join(random.choice(WORDS) for _ in range(30)),
        "content": content, "category": random.choice(CATS), "status": "published" if published else "draft",
        "published_at": when if published else None, "created_at": when, "updated_at": when,
        "image_url": f"/media/test/{i}.jpg", "image_kind": "specific", "image_credit": "Test", "tags": "[]",
        "content_length": len(content), "quality_score": 80,
    }

batch_d, batch_a = [], []
i = start_id
added = 0
while added < need:
    published = random.random() > 0.2
    r = row(i, published)
    if published and random.random() < 0.05:
        r["id"] = str(uuid.uuid4())
        batch_a.append({k: v for k, v in r.items() if k in art_cols})
    else:
        r["id"] = i
        batch_d.append({k: v for k, v in r.items() if k in draft_cols})
    added += 1 if published else 0
    i += 1

def insert(table, rows):
    if not rows:
        return
    cols = list(rows[0].keys())
    db.executemany(f"INSERT INTO {table} ({','.join(cols)}) VALUES ({','.join('?'*len(cols))})", [tuple(r[c] for c in cols) for r in rows])

insert("article_drafts", batch_d)
insert("articles", batch_a)
db.commit()
print("publiés :", db.execute("SELECT COUNT(*) FROM article_drafts WHERE status='published'").fetchone()[0], "+", db.execute("SELECT COUNT(*) FROM articles WHERE status='published'").fetchone()[0],
      "| brouillons :", db.execute("SELECT COUNT(*) FROM article_drafts WHERE status!='published'").fetchone()[0])
