import type { AdSlotName } from "@/lib/types";
import { adSlots } from "@/data/mock-ads";
import { cn } from "@/lib/utils";

type AdSlotProps = {
  slot: AdSlotName;
  className?: string;
};

export function AdSlot({ slot, className }: AdSlotProps) {
  return (
    <aside
      className={cn(
        "flex min-h-14 items-center justify-center border border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wide text-neutral-500",
        className,
      )}
      aria-label={`Emplacement publicitaire ${slot}`}
    >
      {adSlots[slot]}
    </aside>
  );
}
