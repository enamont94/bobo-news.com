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
    slug: "redactions-locales-nouveaux-formats",
    title: "Les redactions locales repensent leurs formats pour mieux couvrir les territoires",
    excerpt:
      "Les medias locaux cherchent un nouvel equilibre entre rapidite, proximite et exigence editoriale.",
    category: "Tech",
    author: "Nora Lefevre",
    date: "27 juin 2026",
    readTime: "5 min",
    image:
      "https://images.unsplash.com/photo-1495020689067-958852a7765e?auto=format&fit=crop&w=1200&q=80",
    trending: true,
    breaking: true,
    tags: ["Medias", "Territoires", "Edition"],
    sections: [
      {
        title: "Un changement de cadence",
        body: [
          "Les equipes locales multiplient les formats courts, les suivis pratiques et les recits de terrain pour mieux servir les lecteurs.",
          "La priorite reste la meme: identifier les sujets utiles, verifier les informations et donner du contexte sans allonger inutilement la lecture.",
        ],
      },
      {
        title: "Le role central du terrain",
        body: [
          "La qualite editoriale depend d'abord de la presence locale, des contacts etablis et de la capacite a recouper rapidement les faits.",
          "Les redactions les plus solides documentent leurs choix, corrigent vite et expliquent clairement ce qui change pour les habitants.",
        ],
      },
      {
        title: "SEO et distribution",
        body: [
          "La distribution devient plus efficace quand le titre, le chapo, l'image et le maillage interne servent le meme angle.",
          "Les formats explicatifs, les questions pratiques et les liens de contexte prolongent la vie d'un article au-dela de l'actualite immediate.",
        ],
      },
    ],
    faq: [
      {
        question: "Comment garder une ligne claire ?",
        answer:
          "En assumant des choix editoriaux simples: prioriser l'utile, expliquer les consequences et corriger publiquement les erreurs.",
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
    title: "Logement : les villes moyennes retrouvent l'attention des acheteurs",
    excerpt:
      "Après plusieurs trimestres prudents, les biens bien situés dans les villes moyennes concentrent une nouvelle demande.",
    category: "France",
    author: "Bobo Immo",
    date: "27 juin 2026",
    readTime: "4 min",
    image:
      "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80",
    trending: true,
    tags: ["France", "Economie"],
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
    slug: "startups-europeennes-productivite",
    title: "Les startups europeennes cherchent de nouveaux gains de productivite",
    excerpt:
      "Organisation commerciale, support client et outils internes deviennent les premiers leviers suivis par les dirigeants.",
    category: "Tech",
    author: "Leo Martin",
    date: "26 juin 2026",
    readTime: "6 min",
    image:
      "https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&w=1200&q=80",
    trending: true,
    tags: ["Tech", "Startups", "Productivite"],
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
        question: "Quels departements changent en premier ?",
        answer: "Marketing, support, operations et ventes sont les fonctions les plus rapides a mesurer et a reorganiser.",
      },
    ],
  },
  {
    slug: "environnement-capteurs-villes",
    title: "Environnement : les capteurs urbains deviennent des outils de pilotage",
    excerpt:
      "Qualité de l'air, bruit et chaleur urbaine alimentent des tableaux de bord publics plus lisibles pour les collectivités.",
    category: "Science",
    author: "Mila Laurent",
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


export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}

export function getCategoryArticles(category: string) {
  return articles.filter((article) => article.category.toLowerCase() === category.toLowerCase());
}
