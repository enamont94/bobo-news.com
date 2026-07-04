import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { getPublicAdSlot } from "@/services/ads.service";
import type { AdSlotFormat, AdSlotName } from "@/lib/types";
import { cn } from "@/lib/utils";

type AdSlotProps = {
  slot: AdSlotName;
  pagePath: string;
  articleSlug?: string;
  format?: AdSlotFormat;
  label?: string;
  active?: boolean;
  imageUrl?: string;
  linkUrl?: string;
  className?: string;
};

const formatClassName: Record<AdSlotFormat, string> = {
  banner: "min-h-16",
  rectangle: "min-h-48",
  sidebar: "min-h-64",
  inline: "min-h-20",
};

export async function AdSlot({ slot, pagePath, articleSlug, format, label, active, imageUrl, linkUrl, className }: AdSlotProps) {
  const config = await getPublicAdSlot(slot);
  const resolvedFormat = format ?? config.format;
  const resolvedLabel = label ?? config.label;
  const isActive = active ?? config.active;
  const resolvedMediaUrl = imageUrl ?? config.mediaUrl ?? config.imageUrl;
  const resolvedTargetUrl = linkUrl ?? config.targetUrl ?? config.linkUrl;
  const resolvedAlt = config.altText ?? resolvedLabel;
  const displayText = isActive
    ? [config.partnerName, resolvedLabel].filter(Boolean).join(" - ") || resolvedLabel
    : config.placeholder;

  const content = (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden border border-neutral-200 bg-neutral-50 px-4 py-3 text-center text-xs font-medium uppercase tracking-wide text-neutral-500",
        formatClassName[resolvedFormat],
        className,
      )}
      aria-label={`Emplacement publicitaire ${slot}`}
    >
      {isActive && resolvedMediaUrl ? (
        <div className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={resolvedMediaUrl} alt={resolvedAlt} className="h-full w-full object-cover" loading="lazy" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-black/0 to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/70 via-black/35 to-transparent px-4 py-3 text-left text-white">
            <span className="line-clamp-2 text-xs font-semibold uppercase tracking-[0.08em]">{displayText}</span>
            <span className="shrink-0 rounded-full border border-white/30 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em]">
              Partenaire
            </span>
          </div>
        </div>
      ) : (
        <div className="flex min-h-full w-full items-center justify-center">
          <span className="max-w-[24ch] text-balance">{displayText}</span>
        </div>
      )}
    </div>
  );

  return (
    <aside className={cn("relative", formatClassName[resolvedFormat], className)}>
      {isActive && resolvedTargetUrl ? (
        <a
          href={buildAdClickHref({
            slot,
            pagePath,
            articleSlug,
            targetUrl: resolvedTargetUrl,
          })}
          target="_blank"
          rel="sponsored noopener noreferrer"
          aria-label={resolvedLabel}
          className="block h-full w-full"
        >
          {content}
        </a>
      ) : (
        content
      )}
      {isActive ? <AnalyticsBeacon eventType="impression" pagePath={pagePath} articleSlug={articleSlug} slotId={slot} targetUrl={resolvedTargetUrl} /> : null}
    </aside>
  );
}

function buildAdClickHref({
  slot,
  pagePath,
  articleSlug,
  targetUrl,
}: {
  slot: AdSlotName;
  pagePath: string;
  articleSlug?: string;
  targetUrl: string;
}) {
  const url = new URL("/api/ads/click", "http://bobo-news.local");
  url.searchParams.set("slotId", slot);
  url.searchParams.set("pagePath", pagePath);
  if (articleSlug) {
    url.searchParams.set("articleSlug", articleSlug);
  }
  url.searchParams.set("target", targetUrl);
  return `${url.pathname}?${url.searchParams.toString()}`;
}
