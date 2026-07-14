export function NewsCardSkeleton() {
  return (
    <div className="flex h-full flex-col border border-neutral-200 bg-white" aria-hidden="true">
      <div className="aspect-[16/9] w-full animate-pulse bg-neutral-200" />
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-3 h-4 w-24 animate-pulse bg-neutral-200" />
        <div className="h-5 w-full animate-pulse bg-neutral-200" />
        <div className="mt-2 h-5 w-3/4 animate-pulse bg-neutral-200" />
        <div className="mt-4 h-4 w-full animate-pulse bg-neutral-100" />
        <div className="mt-2 h-3 w-2/3 animate-pulse bg-neutral-100" />
        <div className="mt-5 h-4 w-28 animate-pulse bg-neutral-200" />
      </div>
    </div>
  );
}

export function NewsGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="news-grid">
      {Array.from({ length: count }).map((_, index) => (
        <NewsCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function NewsHeroSkeleton() {
  return (
    <div className="grid gap-6 border border-neutral-200 bg-white lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]" aria-hidden="true">
      <div className="aspect-[16/9] w-full animate-pulse bg-neutral-200" />
      <div className="flex flex-col justify-center p-6 lg:p-8">
        <div className="mb-4 h-6 w-32 animate-pulse bg-neutral-200" />
        <div className="h-8 w-full animate-pulse bg-neutral-200" />
        <div className="mt-3 h-8 w-3/4 animate-pulse bg-neutral-200" />
        <div className="mt-6 h-5 w-full animate-pulse bg-neutral-100" />
        <div className="mt-2 h-5 w-5/6 animate-pulse bg-neutral-100" />
        <div className="mt-8 h-10 w-44 animate-pulse bg-neutral-200" />
      </div>
    </div>
  );
}