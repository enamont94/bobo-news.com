import { EditorialBadge } from "@/components/article/editorial-badge";
import type { EditorialBadge as EditorialBadgeType } from "@/lib/types";

type BadgeProps = {
  badge?: EditorialBadgeType;
  compact?: boolean;
};

export function Badge({ badge, compact }: BadgeProps) {
  return <EditorialBadge badge={badge} compact={compact} />;
}
