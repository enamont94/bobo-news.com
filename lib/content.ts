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

export const articles: Article[] = [
  {
    slug: "ia-redactions-locales-automatisation",
    title: "L'IA transforme les redactions locales sans remplacer la ligne editoriale",
    excerpt:
      "Les medias locaux testent des workflows automatises pour publier plus vite tout en gardant un controle humain sur les angles sensibles.",
    category: "Tech",
    author: "Nora IA",
    date: "27 juin 2026",
    readTime: "5 min",
    image:
      "https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1200&q=80",
    trending: true,
    breaking: true,
    tags: ["IA", "Medias", "Automatisation"],
    sections: [
      {
        title: "Un changement de cadence",
        body: [
          "La production editoriale automatisee permet de couvrir davantage de sujets locaux, notamment les breves, les agendas publics et les resultats economiques.",
          "Les redactions les plus avancees ne deleguent pas leur ligne editoriale. Elles configurent des sources, des categories, des prompts et des regles de validation.",
        ],
      },
      {
        title: "Le role central des sources",
        body: [
          "La qualite du systeme depend d'abord des flux surveilles. RSS, communiques, APIs et partenaires doivent etre classes par fiabilite.",
          "Une plateforme viable doit conserver les liens de sources, signaler les incertitudes et permettre une relecture rapide avant publication.",
        ],
      },
      {
        title: "SEO et distribution",
        body: [
          "L'automatisation devient rentable quand l'article, les metadonnees, les images et les publications sociales sont produits dans le meme flux.",
          "Les schemas FAQ, les donnees Open Graph et le maillage interne augmentent la valeur de chaque contenu publie.",
        ],
      },
    ],
    faq: [
      {
        question: "Un humain doit-il encore valider les articles ?",
        answer:
          "Oui pour les sujets sensibles. Les contenus a faible risque peuvent etre publies automatiquement avec des regles strictes.",
      },
      {
        question: "Quels contenus sont les plus adaptes ?",
        answer:
          "Les breves locales, les analyses de tendances, les resumes d'evenements et les contenus evergreen SEO.",
      },
    ],
  },
  {
    slug: "immobilier-villes-moyennes-rebond",
    title: "Immobilier : les villes moyennes retrouvent l'attention des acheteurs",
    excerpt:
      "Apres plusieurs trimestres prudents, les biens bien situes dans les villes moyennes concentrent une nouvelle demande.",
    category: "France",
    author: "Bobo Immo",
    date: "27 juin 2026",
    readTime: "4 min",
    image:
      "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80",
    trending: true,
    tags: ["Immobilier", "Economie"],
    sections: [
      {
        title: "Une demande plus selective",
        body: [
          "Les acheteurs comparent davantage les charges, la performance energetique et l'acces aux transports.",
          "Les vendeurs qui ajustent rapidement leur prix reduisent les delais de transaction.",
        ],
      },
    ],
    faq: [
      {
        question: "Le marche repart-il partout ?",
        answer: "Non. Le rebond reste localise et depend fortement de l'emploi, des transports et du prix au metre carre.",
      },
    ],
  },
  {
    slug: "startups-europeennes-productivite-ia",
    title: "Les startups europeennes misent sur l'IA pour gagner en productivite",
    excerpt:
      "Automatisation commerciale, support client et generation de contenu deviennent les premiers cas d'usage mesurables.",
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
        title: "Des gains operationnels",
        body: [
          "Les equipes reduisent le temps passe sur les taches repetitives et reutilisent les contenus sur plusieurs canaux.",
          "Les dirigeants demandent des indicateurs simples : temps gagne, cout par contenu, taux de conversion et qualite percue.",
        ],
      },
    ],
    faq: [
      {
        question: "Quels departements adoptent l'IA en premier ?",
        answer: "Marketing, support, operations et ventes sont les fonctions les plus rapides a instrumenter.",
      },
    ],
  },
  {
    slug: "environnement-capteurs-villes",
    title: "Environnement : les capteurs urbains deviennent des outils de pilotage",
    excerpt:
      "Qualite de l'air, bruit et chaleur urbaine alimentent des tableaux de bord publics plus lisibles pour les collectivites.",
    category: "Science",
    author: "Mila IA",
    date: "26 juin 2026",
    readTime: "4 min",
    image:
      "https://images.unsplash.com/photo-1472148439583-1f4cf81b80e0?auto=format&fit=crop&w=1200&q=80",
    tags: ["Environnement", "Science"],
    sections: [
      {
        title: "Des donnees plus actionnables",
        body: [
          "Les mesures en temps reel aident les villes a adapter les plans de circulation et les zones d'ombre.",
          "Le prochain enjeu consiste a rendre ces donnees comprehensibles sans simplifier les limites scientifiques.",
        ],
      },
    ],
    faq: [
      {
        question: "Les donnees sont-elles publiques ?",
        answer: "De plus en plus souvent, mais les formats et les frequences de mise a jour restent heterogenes.",
      },
    ],
  },
];

export const dashboardMetrics = [
  { label: "Articles publies", value: "1 284", delta: "+18%" },
  { label: "Publications sociales", value: "3 902", delta: "+24%" },
  { label: "Visiteurs", value: "486k", delta: "+12%" },
  { label: "Score SEO", value: "91", delta: "+6 pts" },
];

export const workflow = ["Collecte", "Analyse", "Fusion", "Plan", "Redaction", "SEO", "Publication"];

export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}

export function getCategoryArticles(category: string) {
  return articles.filter((article) => article.category.toLowerCase() === category.toLowerCase());
}
