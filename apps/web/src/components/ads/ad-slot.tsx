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
  leaderboard: "min-h-16",
  large_banner: "min-h-28",
  medium_rectangle: "min-h-48",
  mobile_banner: "min-h-20",
  inline: "min-h-20",
  banner: "min-h-16",
  rectangle: "min-h-48",
  sidebar: "min-h-64",
};

export async function AdSlot({ slot, pagePath, articleSlug, format, label, active, imageUrl, linkUrl, className }: AdSlotProps) {
  const config = await getPublicAdSlot(slot);
  const resolvedFormat = format ?? config.format;
  const resolvedLabel = label ?? config.label;
  const isActive = active ?? config.active;
  const resolvedMediaUrl = imageUrl ?? config.mediaUrl ?? config.imageUrl;
  const resolvedTargetUrl = linkUrl ?? config.targetUrl ?? config.linkUrl;
  const resolvedAlt = config.altText ?? resolvedLabel;
  const aspectRatio = config.aspectRatio?.replace(" / ", "/") ?? `${config.width}/${config.height}`;
  const displayText = isActive
    ? [config.partnerName, resolvedLabel].filter(Boolean).join(" - ") || resolvedLabel
    : config.placeholder;

  const isSidebar = slot.toLowerCase().includes("sidebar");
  const maxHClass = isSidebar ? "max-h-[300px]" : "max-h-[150px] md:max-h-[220px]";
  const resolvedMaxHeight = isSidebar ? "300px" : "220px";

  const content = (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden border border-neutral-200 bg-neutral-50 px-4 py-3 text-center text-xs font-medium uppercase tracking-wide text-neutral-500",
        formatClassName[resolvedFormat],
        maxHClass,
        className,
      )}
      style={{ aspectRatio, maxHeight: resolvedMaxHeight }}
      aria-label={`Emplacement publicitaire ${slot}`}
    >
      {isActive && resolvedMediaUrl ? (
        <div className="absolute inset-0 h-full w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={resolvedMediaUrl} alt={resolvedAlt} className="h-full w-full object-cover object-center" loading="lazy" />
        </div>
      ) : (
        <div className="flex min-h-full w-full items-center justify-center">
          <span className="max-w-[24ch] text-balance">{displayText}</span>
        </div>
      )}
    </div>
  );

  return (
    <aside className={cn("relative", formatClassName[resolvedFormat], maxHClass, className)}>
      {isActive && resolvedTargetUrl ? (
        <a
          href={buildAdClickHref({
            slot,
            pagePath,
            articleSlug,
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
}: {
  slot: AdSlotName;
  pagePath: string;
  articleSlug?: string;
}) {
  const url = new URL("/api/ads/click", "http://bobo-news.local");
  url.searchParams.set("slotId", slot);
  url.searchParams.set("pagePath", pagePath);
  if (articleSlug) {
    url.searchParams.set("articleSlug", articleSlug);
  }
  return `${url.pathname}?${url.searchParams.toString()}`;
}
