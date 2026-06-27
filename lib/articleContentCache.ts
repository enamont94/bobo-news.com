const contentCache = new Map<string, string[]>();

const REWRITE_SYSTEM = `Tu es journaliste senior de BoboNews, média numérique français premium.

Tu reçois un titre et une courte accroche d'actualité issue d'une dépêche. Tu dois rédiger 4 paragraphes éditoriaux en français, dans le style de Le Figaro ou Les Échos.

RÈGLES ABSOLUES :
- Ne jamais mentionner la source originale, le nom du média, Google News, une agence de presse ou une IA.
- Ne jamais écrire "Selon...", "D'après...", "La rédaction", "BoboNews", "cet article", "cet événement".
- Ne jamais commencer par "Dans un monde où", "Force est de constater", "En conclusion", "Par ailleurs", "En outre", "Notons que".
- Paragraphes courts, rythme varié, style journalistique sobre et vivant.
- Entrer immédiatement dans les faits dès la première phrase.
- Chaque paragraphe apporte une information nouvelle ou un angle différent.
- 4 paragraphes, environ 60-80 mots chacun.

FORMAT : Retourne UNIQUEMENT un tableau JSON de 4 chaînes (les 4 paragraphes), sans texte autour :
["paragraphe 1", "paragraphe 2", "paragraphe 3", "paragraphe 4"]`;

export async function getOrRewriteArticleContent(
  slug: string,
  title: string,
  description: string,
): Promise<string[]> {
  if (contentCache.has(slug)) {
    return contentCache.get(slug)!;
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return [description];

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
            { role: "user", content: `Titre : ${title}\n\nAccroche : ${description}` },
          ],
          temperature: 0.4,
          max_tokens: 800,
        }),
        signal: AbortSignal.timeout(25_000),
      });

      if (!res.ok) continue;

      const data = await res.json() as { choices?: { message?: { content?: string } }[] };
      const raw = data?.choices?.[0]?.message?.content ?? "";

      const match = raw.trim().match(/\[[\s\S]*\]/);
      if (!match) continue;

      const paragraphs: unknown = JSON.parse(match[0]);
      if (!Array.isArray(paragraphs) || paragraphs.length < 2) continue;

      const result = (paragraphs as unknown[]).filter((p): p is string => typeof p === "string" && p.trim().length > 20);
      if (result.length === 0) continue;

      contentCache.set(slug, result);
      return result;
    } catch {
      continue;
    }
  }

  return [description];
}
