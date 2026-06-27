import { cleanArticleText, createCleanExcerpt } from "@/lib/text";

export type Article = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  date: string;
  readTime: string;
  image: string;
  trending?: boolean;
  breaking?: boolean;
  tags: string[];
  sections: { title: string; body: string[] }[];
  faq: { question: string; answer: string }[];
};

export const categories = [
  "France",
  "International",
  "Tech",
  "Sport",
  "Politique",
  "Science",
  "Culture",
];

const rawArticles: Article[] = [
  {
    slug: "ia-redactions-locales-automatisation",
    title: "L'IA transforme les rédactions locales sans remplacer la ligne éditoriale",
    excerpt:
      "Les médias locaux testent des workflows automatisés pour publier plus vite tout en gardant un contrôle humain sur les angles sensibles.",
    category: "Tech",
    author: "Nora IA",
    date: "27 juin 2026",
    readTime: "5 min",
    image:
      "https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1200&q=80",
    trending: true,
    breaking: true,
    tags: ["IA", "Médias", "Automatisation"],
    sections: [
      {
        title: "Un changement de cadence",
        body: [
          "La production éditoriale automatisée permet de couvrir davantage de sujets locaux, notamment les brèves, les agendas publics et les résultats économiques.",
          "Les rédactions les plus avancées ne délèguent pas leur ligne éditoriale. Elles configurent des sources, des catégories, des prompts et des règles de validation.",
        ],
      },
      {
        title: "Le rôle central des sources",
        body: [
          "La qualité du système dépend d'abord des flux surveillés. RSS, communiqués, APIs et partenaires doivent être classés par fiabilité.",
          "Une plateforme viable doit conserver les liens de sources, signaler les incertitudes et permettre une relecture rapide avant publication.",
        ],
      },
      {
        title: "SEO et distribution",
        body: [
          "L'automatisation devient rentable quand l'article, les métadonnées, les images et les publications sociales sont produits dans le même flux.",
          "Les schémas FAQ, les données Open Graph et le maillage interne augmentent la valeur de chaque contenu publié.",
        ],
      },
    ],
    faq: [
      {
        question: "Un humain doit-il encore valider les articles ?",
        answer:
          "Oui pour les sujets sensibles. Les contenus à faible risque peuvent être publiés automatiquement avec des règles strictes.",
      },
      {
        question: "Quels contenus sont les plus adaptes ?",
        answer:
          "Les brèves locales, les analyses de tendances, les résumés d'événements et les contenus evergreen SEO.",
      },
    ],
  },
  {
    slug: "immobilier-villes-moyennes-rebond",
    title: "Immobilier : les villes moyennes retrouvent l'attention des acheteurs",
    excerpt:
      "Après plusieurs trimestres prudents, les biens bien situés dans les villes moyennes concentrent une nouvelle demande.",
    category: "France",
    author: "Bobo Immo",
    date: "27 juin 2026",
    readTime: "4 min",
    image:
      "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80",
    trending: true,
    tags: ["Immobilier", "Économie"],
    sections: [
      {
        title: "Une demande plus sélective",
        body: [
          "Les acheteurs comparent davantage les charges, la performance énergétique et l'accès aux transports.",
          "Les vendeurs qui ajustent rapidement leur prix réduisent les délais de transaction.",
        ],
      },
    ],
    faq: [
      {
        question: "Le marché repart-il partout ?",
        answer: "Non. Le rebond reste localisé et dépend fortement de l'emploi, des transports et du prix au mètre carré.",
      },
    ],
  },
  {
    slug: "startups-europeennes-productivite-ia",
    title: "Les startups européennes misent sur l'IA pour gagner en productivité",
    excerpt:
      "Automatisation commerciale, support client et génération de contenu deviennent les premiers cas d'usage mesurables.",
    category: "Tech",
    author: "Leo IA",
    date: "26 juin 2026",
    readTime: "6 min",
    image:
      "https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&w=1200&q=80",
    trending: true,
    tags: ["Business", "Tech", "IA"],
    sections: [
      {
        title: "Des gains opérationnels",
        body: [
          "Les équipes réduisent le temps passé sur les tâches répétitives et réutilisent les contenus sur plusieurs canaux.",
          "Les dirigeants demandent des indicateurs simples : temps gagné, coût par contenu, taux de conversion et qualité perçue.",
        ],
      },
    ],
    faq: [
      {
        question: "Quels départements adoptent l'IA en premier ?",
        answer: "Marketing, support, opérations et ventes sont les fonctions les plus rapides à instrumenter.",
      },
    ],
  },
  {
    slug: "environnement-capteurs-villes",
    title: "Environnement : les capteurs urbains deviennent des outils de pilotage",
    excerpt:
      "Qualité de l'air, bruit et chaleur urbaine alimentent des tableaux de bord publics plus lisibles pour les collectivités.",
    category: "Science",
    author: "Mila IA",
    date: "26 juin 2026",
    readTime: "4 min",
    image:
      "https://images.unsplash.com/photo-1472148439583-1f4cf81b80e0?auto=format&fit=crop&w=1200&q=80",
    tags: ["Environnement", "Science"],
    sections: [
      {
        title: "Des données plus actionnables",
        body: [
          "Les mesures en temps réel aident les villes à adapter les plans de circulation et les zones d'ombre.",
          "Le prochain enjeu consiste à rendre ces données compréhensibles sans simplifier les limites scientifiques.",
        ],
      },
    ],
    faq: [
      {
        question: "Les données sont-elles publiques ?",
        answer: "De plus en plus souvent, mais les formats et les fréquences de mise à jour restent hétérogènes.",
      },
    ],
  },
];

export const articles: Article[] = rawArticles.map((article) => {
  const title = cleanArticleText(article.title);

  return {
    ...article,
    title,
    excerpt: createCleanExcerpt(title, article.excerpt),
    category: cleanArticleText(article.category),
    author: cleanArticleText(article.author),
    tags: article.tags.map(cleanArticleText),
    sections: article.sections.map((section) => ({
      title: cleanArticleText(section.title),
      body: section.body.map(cleanArticleText),
    })),
    faq: article.faq.map((item) => ({
      question: cleanArticleText(item.question),
      answer: cleanArticleText(item.answer),
    })),
  };
});

export const dashboardMetrics = [
  { label: "Articles publiés", value: "1 284", delta: "+18%" },
  { label: "Publications sociales", value: "3 902", delta: "+24%" },
  { label: "Visiteurs", value: "486k", delta: "+12%" },
  { label: "Score SEO", value: "91", delta: "+6 pts" },
];

export const workflow = ["Collecte", "Analyse", "Fusion", "Plan", "Rédaction", "SEO", "Publication"];

export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}

export function getCategoryArticles(category: string) {
  return articles.filter((article) => article.category.toLowerCase() === category.toLowerCase());
}
