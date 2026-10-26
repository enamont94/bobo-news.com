import { cleanEditorialMarkdown } from "./editorial-text";

const IMAGE_PATTERN = /^!\[([^\]]*)\]\((\S+?)(?:\s+["']([^"']*)["'])?\)$/;

export function normalizeArticleMarkdown(markdown: string, articleTitle?: string) {
  const normalizedTitle = normalizeComparable(articleTitle ?? "");
  const lines = markdown.replace(/\r\n?/g, "\n").replace(/[\u200B\u00A0]/g, " ").split("\n");
  const seenImages = new Set<string>();
  let imageCount = 0;
  const output: string[] = [];
  let insideCallout = false;
  let calloutLines: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (/^:::(?:note|info|warning|encadré)?\s*$/i.test(trimmed)) {
      if (insideCallout) {
        output.push("> **À noter**", ">", ...calloutLines.map((value) => `> ${value.trim()}`), ">", "");
        calloutLines = [];
        insideCallout = false;
      } else {
        insideCallout = true;
      }
      continue;
    }

    if (insideCallout) {
      calloutLines.push(line);
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      const headingText = heading[2].replace(/[*_`]/g, "").trim();
      if (heading[1] === "#" && normalizeComparable(headingText) === normalizedTitle) {
        continue;
      }
      const level = heading[1].length === 1 ? 2 : Math.min(4, heading[1].length);
      output.push(`${"#".repeat(level)} ${headingText}`);
      continue;
    }

    const image = trimmed.match(IMAGE_PATTERN);
    if (image) {
      const url = image[2];
      if (imageCount >= 3 || seenImages.has(normalizeImageUrl(url)) || !isSafeUrl(url)) {
        continue;
      }
      imageCount += 1;
      seenImages.add(normalizeImageUrl(url));
    }

    output.push(line);
  }

  if (insideCallout && calloutLines.length) {
    output.push("> **À noter**", ">", ...calloutLines.map((value) => `> ${value.trim()}`), ">", "");
  }

  return output.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function buildArticleMarkdown(article: { title: string; content: string; excerpt?: string; chapo?: string; sections?: { context?: string; facts?: string[]; perspective?: string } }) {
  // Le corps de l'article fait foi ; plus d'intertitres génériques
  // (« Contexte », « Les faits », « Perspective ») ajoutés à l'affichage.
  const body = article.content?.trim()
    ? article.content
    : [article.sections?.context, article.sections?.facts?.join("\n\n"), article.sections?.perspective].filter(Boolean).join("\n\n");
  const markdown = normalizeArticleMarkdown(cleanEditorialMarkdown(body), article.title);
  // Le chapô est affiché sous le titre : on ne le répète pas en tête du texte.
  const chapo = normalizeComparable(article.chapo ?? article.excerpt ?? "");
  const [first, ...rest] = markdown.split(/\n{2,}/);
  if (chapo.length > 40 && rest.length && normalizeComparable(first) === chapo) return rest.join("\n\n");
  return markdown;
}

export function getArticleOutline(markdown: string) {
  return markdown.split("\n").map((line) => line.match(/^#{2,3}\s+(.+?)\s*#*$/)?.[1]?.trim()).filter((value): value is string => Boolean(value));
}

export function isSafeUrl(value: string) {
  return /^(?:https:\/\/|\/|#)/i.test(value) && !/^(?:javascript|data|vbscript):/i.test(value);
}

function normalizeComparable(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase();
}

function normalizeImageUrl(value: string) {
  try { return new URL(value, "https://bobo-news.com").toString().replace(/[?&](?:w|width|h|height)=\d+/gi, ""); } catch { return value; }
}
