import type { AdSlotConfig, AdSlotFormat, AdSlotName } from "@/lib/types";
import { adSlots } from "@/data/mock-ads";
import { cn } from "@/lib/utils";

type AdSlotProps = {
  slot: AdSlotName;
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

export function AdSlot({ slot, format, label, active, imageUrl, linkUrl, className }: AdSlotProps) {
  const config: AdSlotConfig = {
    ...adSlots[slot],
    format: format ?? adSlots[slot].format,
    label: label ?? adSlots[slot].label,
    active: active ?? adSlots[slot].active,
    imageUrl: imageUrl ?? adSlots[slot].imageUrl,
    linkUrl: linkUrl ?? adSlots[slot].linkUrl,
  };

  const content = (
    <div
      className={cn(
        "flex items-center justify-center border border-neutral-200 bg-neutral-50 px-4 py-3 text-center text-xs font-medium uppercase tracking-wide text-neutral-500",
        formatClassName[config.format],
        className,
      )}
      aria-label={`Emplacement publicitaire ${slot}`}
    >
      {config.active && config.imageUrl ? (
        // Future paid placements can render an image here.
        <span>{config.label}</span>
      ) : (
        <span>{config.label}</span>
      )}
    </div>
  );

  if (config.active && config.linkUrl) {
    return (
      <aside>
        <a href={config.linkUrl}>{content}</a>
      </aside>
    );
  }

  return <aside>{content}</aside>;
}
