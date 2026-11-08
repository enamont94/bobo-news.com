type NewsItem = { id: string; category: string; publishedAt?: string };

/** Deterministic diversity; newest first within each category, no random reshuffle. */
export function diverseRecentArticles<T extends NewsItem>(articles: T[], limit = 8, now = Date.now()): T[] {
  const remaining = [...new Map(articles.filter((item) => {
    const date = Date.parse(item.publishedAt ?? "");
    return Number.isFinite(date) && date <= now;
  }).map((item) => [item.id, item])).values()]
    .sort((a, b) => Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!));
  const result: T[] = [];
  while (remaining.length && result.length < limit) {
    const last = result.at(-1)?.category;
    const next = remaining.findIndex((item) => item.category !== last);
    result.push(remaining.splice(Math.max(0, next), 1)[0]);
  }
  return result;
}

export function editorialSlots(articles: Array<{ status?: string; publishedAt?: string; scheduledAt?: string }>, now = Date.now()) {
  const start = Math.floor(now / 3_600_000) * 3_600_000 - 23 * 3_600_000;
  return Array.from({ length: 24 }, (_, index) => {
    const time = start + index * 3_600_000;
    const count = articles.filter((article) => {
      if (article.status !== "published") return false;
      const date = Date.parse(article.publishedAt ?? "");
      return date >= time && date < time + 3_600_000 && date <= now;
    }).length;
    const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" }).format(time));
    return { time, count, active: hour >= 6 && hour <= 23, overdue: time + 3_600_000 <= now - 2 * 3_600_000 };
  });
}
