/** Article IDs may be numeric draft IDs or string IDs such as art-001. */
export function articleIdentifierFromUnknown(value: unknown): string | number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string" && value.trim()) return value.trim();
  return undefined;
}
