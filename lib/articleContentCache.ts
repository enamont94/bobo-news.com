export type EditorialFormat = "flash" | "brief" | "article" | "analysis" | "live";

export type LiveUpdate = {
  time: string;
  title: string;
  body: string;
};

export type EditorialSection = {
  heading: string;
  paragraphs: string[];
};

export type EditorialArticleContent = {
  format: EditorialFormat;
  chapo: string;
  sections: EditorialSection[];
  liveUpdates?: LiveUpdate[];
  faq?: { question: string; answer: string }[];
  sourceNote: string;
};

const contentCache = new Map<string, EditorialArticleContent>();

const FORMAT_RULES = `
REGLE DE FORMAT BOBONEWS :
- Flash : 120 a 200 mots, seulement si le sujet vient de tomber, format explicitement temporaire.
- Breve : 400 a 600 mots, actualite simple.
- Article : 800 a 1200 mots, format par defaut.
- Analyse : 1500 a 2500 mots, sujet important ou complexe.
- Direct : jamais un article court. Produire une chronologie, un score ou etat de situation si disponible, puis un resume et du contexte.

Ne jamais publier moins de 400 mots sauf format "flash" assume.
Pour un titre commencant par DIRECT, LIVE ou EN DIRECT, choisir obligatoirement "live".
`;

const REWRITE_SYSTEM = `Tu es journaliste senior de BoboNews, media numerique francais premium.

Tu ne resumes pas un flux RSS. Tu transformes un signal d'actualite court en contenu editorial utile, lisible et credible.

${FORMAT_RULES}

OBJECTIF :
- Extraire les faits certains du titre et de l'accroche.
- Ne pas inventer de score, de citation, de duree, de nom ou de consequence non present dans les elements fournis.
- Ajouter du contexte journalistique quand il est deductible sans hallucination : enjeux, acteurs, chronologie prudente, questions encore ouvertes.
- Supprimer les doublons et toute trace d'agregation.

REGLES ABSOLUES :
- Ne jamais mentionner Google News, RSS, une IA, un modele, une depeche ou "cet article".
- Ne jamais repeter l'accroche telle quelle.
- Ne jamais ecrire "Selon...", "D'apres...", "Force est de constater", "Dans un monde ou", "En conclusion", "Par ailleurs", "En outre", "Notons que".
- Chaque section doit apporter une information ou un angle different.
- Si une information manque, l'indiquer sobrement dans l'angle editorial, sans remplir avec du vide.
- Style presse nationale : precis, sobre, vivant, phrases de longueur variee.

FORMAT DE SORTIE :
Retourne UNIQUEMENT un objet JSON strict, sans Markdown, sans texte autour :
{
  "format": "flash|brief|article|analysis|live",
  "chapo": "2 a 4 phrases, sans repetition du titre",
  "sections": [
    { "heading": "Intertitre journalistique", "paragraphs": ["paragraphe", "paragraphe"] }
  ],
  "liveUpdates": [
    { "time": "20h49 ou A retenir", "title": "fait court", "body": "developpement factuel" }
  ],
  "faq": [
    { "question": "question utile lecteur", "answer": "reponse courte et factuelle" }
  ],
  "sourceNote": "phrase sobre indiquant que les informations sont verifiees a partir des sources disponibles"
}`;

function isLiveTitle(title: string) {
  return /^(direct|live|en direct)\b/i.test(title.trim());
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function normalizeContent(payload: Partial<EditorialArticleContent>, title: string, description: string): EditorialArticleContent | null {
  const live = isLiveTitle(title);
  const format = live ? "live" : payload.format;
  if (!format || !["flash", "brief", "article", "analysis", "live"].includes(format)) return null;

  const sections = Array.isArray(payload.sections)
    ? payload.sections
        .map((section) => ({
          heading: String(section?.heading ?? "").trim(),
          paragraphs: Array.isArray(section?.paragraphs)
            ? section.paragraphs.map((p) => String(p).trim()).filter((p) => p.length > 40)
            : [],
        }))
        .filter((section) => section.heading.length > 2 && section.paragraphs.length > 0)
    : [];

  if (sections.length === 0) return null;

  const chapo = String(payload.chapo ?? "").trim();
  if (chapo.length < 80 || chapo === description) return null;

  const liveUpdates = Array.isArray(payload.liveUpdates)
    ? payload.liveUpdates
        .map((update) => ({
          time: String(update?.time ?? "").trim() || "A retenir",
          title: String(update?.title ?? "").trim(),
          body: String(update?.body ?? "").trim(),
        }))
        .filter((update) => update.title.length > 2 && update.body.length > 20)
    : undefined;

  const faq = Array.isArray(payload.faq)
    ? payload.faq
        .map((item) => ({
          question: String(item?.question ?? "").trim(),
          answer: String(item?.answer ?? "").trim(),
        }))
        .filter((item) => item.question.length > 8 && item.answer.length > 25)
    : undefined;

  const totalWords = wordCount([chapo, ...sections.flatMap((s) => s.paragraphs)].join(" "));
  if (!live && format !== "flash" && totalWords < 350) return null;
  if (live && (!liveUpdates || liveUpdates.length < 2)) return null;

  return {
    format,
    chapo,
    sections,
    liveUpdates,
    faq,
    sourceNote: String(payload.sourceNote ?? "").trim() || "Les informations sont verifiees et remises en contexte a partir des sources disponibles au moment de la publication.",
  };
}

function fallbackContent(title: string, description: string): EditorialArticleContent {
  const live = isLiveTitle(title);
  const cleanTitle = title.replace(/^(direct|live|en direct)\.?\s*/i, "").trim();

  if (live) {
    return {
      format: "live",
      chapo: `${cleanTitle} fait l'objet d'un suivi en direct. Les elements confirmes sont remis en ordre afin de distinguer les faits etablis, le contexte sportif et les points qui restent a preciser.`,
      liveUpdates: [
        {
          time: "A retenir",
          title: "Le fait principal",
          body: description,
        },
        {
          time: "Contexte",
          title: "Une situation encore evolutive",
          body: "Le direct sera enrichi a mesure que de nouveaux elements fiables seront disponibles.",
        },
      ],
      sections: [
        {
          heading: "Ce que l'on sait",
          paragraphs: [
            description,
            "Les informations disponibles restent limitees a ce stade. La redaction privilegie une presentation prudente des faits confirmes plutot qu'un developpement artificiel.",
          ],
        },
        {
          heading: "Pourquoi ce direct compte",
          paragraphs: [
            "Un direct doit permettre au lecteur de suivre l'evolution d'une situation, pas seulement de lire une breve. Cette page est donc structuree autour d'une chronologie et d'un resume appele a etre complete.",
          ],
        },
      ],
      sourceNote: "Les informations seront completees a partir des sources disponibles et verifiees au fil de l'actualite.",
    };
  }

  return {
    format: "brief",
    chapo: `${description} La redaction remet les faits en contexte et distingue les informations confirmees des elements qui restent a preciser.`,
    sections: [
      {
        heading: "Les faits",
        paragraphs: [
          description,
          "A ce stade, les elements disponibles ne permettent pas de developper davantage sans risquer d'ajouter des informations non confirmees.",
        ],
      },
      {
        heading: "Ce qu'il faut surveiller",
        paragraphs: [
          "L'article sera enrichi lorsque plusieurs sources fiables permettront d'etablir une chronologie plus complete, d'ajouter le contexte utile et de preciser les consequences.",
        ],
      },
    ],
    sourceNote: "Les informations sont verifiees a partir des sources disponibles au moment de la publication.",
  };
}

export async function getOrRewriteArticleContent(
  slug: string,
  title: string,
  description: string,
): Promise<EditorialArticleContent> {
  if (contentCache.has(slug)) {
    return contentCache.get(slug)!;
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return fallbackContent(title, description);

  const target = isLiveTitle(title)
    ? "Format obligatoire : live. Produire au moins 4 entrees de chronologie si les faits fournis le permettent, puis 3 sections de contexte."
    : "Format attendu : article sauf sujet mineur. Viser 800 a 1200 mots, au minimum 5 sections et aucune repetition.";

  const models = [
    "meta-llama/llama-3.1-8b-instruct:free",
    "mistralai/mistral-7b-instruct:free",
    "google/gemma-2-9b-it:free",
  ];

  for (const model of models) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.OPENROUTER_SITE_URL ?? "https://bobo-news.com",
          "X-Title": "BoboNews",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: REWRITE_SYSTEM },
            { role: "user", content: `Titre : ${title}\n\nAccroche : ${description}\n\n${target}` },
          ],
          temperature: 0.35,
          max_tokens: 4200,
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(35_000),
      });

      if (!res.ok) continue;

      const data = await res.json() as { choices?: { message?: { content?: string } }[] };
      const raw = data?.choices?.[0]?.message?.content ?? "";
      const parsed = JSON.parse(raw.trim().replace(/^```json\s*/i, "").replace(/```$/i, ""));
      const result = normalizeContent(parsed, title, description);
      if (!result) continue;

      contentCache.set(slug, result);
      return result;
    } catch {
      continue;
    }
  }

  return fallbackContent(title, description);
}
