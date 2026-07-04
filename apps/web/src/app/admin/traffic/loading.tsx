export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="h-24 animate-pulse border border-neutral-200 bg-neutral-100" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-24 animate-pulse border border-neutral-200 bg-neutral-100" />
        <div className="h-24 animate-pulse border border-neutral-200 bg-neutral-100" />
        <div className="h-24 animate-pulse border border-neutral-200 bg-neutral-100" />
        <div className="h-24 animate-pulse border border-neutral-200 bg-neutral-100" />
      </div>
    </div>
  );
}
