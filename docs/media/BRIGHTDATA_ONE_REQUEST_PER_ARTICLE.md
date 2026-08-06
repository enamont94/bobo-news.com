# Méthode images — Bright Data

## Règle impérative

La récupération d’image est effectuée selon la règle suivante :

> **1 article = 1 photo = 1 requête Bright Data**

Une fois l’image sélectionnée et enregistrée, aucune autre requête de recherche
d’image ne doit être exécutée pour cet article.

## Fournisseur unique

Le fournisseur de recherche est Bright Data Web Access API, avec la zone :

```text
bobo_news_images
```

Exemple de requête fourni par Bright Data :

```bash
curl https://api.brightdata.com/request \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer [BRIGHT_DATA_API_KEY]" \
  -d '{
    "zone": "bobo_news_images",
    "url": "https://www.google.com/search?q=pizza",
    "format": "json",
    "data_format": "parsed"
  }'
```

## Exemple proxy fourni

La commande suivante utilise le proxy Bright Data directement :

```bash
curl --proxy brd.superproxy.io:44445 \
  --proxy-user "brd-customer-[CUSTOMER]-zone-bobo_news_images:[PROXY_PASSWORD]" \
  --ssl-no-revoke \
  "https://www.google.com/searchbyimage?image_url=https%3A%2F%2Fexample.com%2Fimage.jpg&download=1"
```

Cette URL (`searchbyimage`) effectue une recherche inversée à partir d’une
image déjà connue. Pour le traitement d’un article sans image existante, la
même connexion proxy doit appeler Google Images avec une requête texte :

```text
https://www.google.com/search?tbm=isch&safe=active&q=<QUERY_ARTICLE>
```

Dans les deux cas, l’appel de recherche est limité à une seule requête par
article. Le mot de passe proxy ne doit jamais être écrit dans le code, les
logs, Git ou un fichier Markdown.

La clé API ne doit jamais être commitée. Elle doit être fournie par une
variable d’environnement serveur, par exemple `BRIGHT_DATA_API_KEY`.

## Flux d’un article

1. Construire une seule requête Google Images à partir du titre, du résumé et
   de la catégorie de l’article.
2. Appeler Bright Data exactement une fois.
3. Lire les résultats retournés et retenir la première image valide selon les
   règles éditoriales existantes : URL HTTPS, domaine autorisé, image non
   décorative, dimensions suffisantes et ratio exploitable.
4. Télécharger cette image une seule fois, la convertir en WebP et la stocker
   dans le média de l’article.
5. Marquer la recherche comme terminée, que le résultat soit positif ou non.
6. Ne lancer aucun fallback ni seconde recherche pour le même article.

## Interdictions

Les anciennes stratégies suivantes sont supprimées du flux actif :

- boucle sur plusieurs requêtes Google ;
- fallback Openverse ;
- fallback Wikimedia Commons ;
- recherche directe supplémentaire sur la page source ;
- nouvelle recherche après rejet d’un candidat.

Le rejet d’une image ne déclenche pas une nouvelle requête. L’article passe en
échec avec son code d’erreur et pourra être retraité explicitement par une
action de maintenance séparée.

## Comptage et idempotence

- Le verrou par article est acquis avant l’appel Bright Data.
- `image_search_completed` est positionné à `1` après la tentative unique.
- Un article déjà traité ne consomme aucune nouvelle requête, sauf recherche
  forcée explicitement.
- `image_api_usage.request_count` est incrémenté une seule fois par article,
  juste avant l’appel Bright Data.
- Les erreurs Bright Data et les résultats sans image sont journalisés.

## Variables d’environnement

```text
BRIGHT_DATA_API_KEY=
BRIGHT_DATA_ZONE=bobo_news_images
BRIGHT_DATA_ENDPOINT=https://api.brightdata.com/request
BRIGHT_DATA_TIMEOUT_MS=30000
```

Pour configurer le secret Cloudflare sans le committer :

```bash
npx wrangler secret put BRIGHT_DATA_API_KEY --config apps/worker/wrangler.toml
```

Les variables doivent être configurées dans le runtime du Worker/serveur et
ne doivent pas être exposées au navigateur.

## Contrat de réponse à confirmer

Le parseur doit accepter le format JSON retourné par Bright Data et extraire
une liste de résultats contenant au minimum :

```ts
type BrightDataImageResult = {
  imageUrl: string;
  sourcePageUrl?: string;
  title?: string;
  width?: number;
  height?: number;
};
```

Avant la mise en production, enregistrer un exemple JSON réel du playground
Bright Data afin de valider les chemins exacts des champs image, titre et page
source. Aucun secret ne doit figurer dans cet exemple.

## Critère de validation

Pour chaque article traité, les logs doivent permettre de vérifier :

```text
articleId -> bright-data-request-count: 1 -> selected-image-count: 0 ou 1
```

Il ne doit exister aucun second appel de recherche d’image pour le même
`articleId` pendant la même exécution.
