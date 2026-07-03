export default function EditorialAdminLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-live="polite">
      <div className="space-y-3">
        <div className="h-4 w-32 bg-neutral-200" />
        <div className="h-10 w-72 bg-neutral-200" />
        <div className="h-4 w-full max-w-3xl bg-neutral-100" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-32 border border-neutral-200 bg-white" />
        ))}
      </div>

      <div className="grid gap-6 2xl:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-80 border border-neutral-200 bg-white" />
        ))}
      </div>
    </div>
  );
}
