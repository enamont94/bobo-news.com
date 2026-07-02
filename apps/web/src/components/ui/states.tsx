export function LoadingState() {
  return <div className="min-h-32 animate-pulse border border-neutral-200 bg-neutral-100" aria-busy="true" />;
}

export function EmptyState({ message = "Aucun contenu disponible." }: { message?: string }) {
  return <p className="border border-neutral-200 p-6 text-sm text-neutral-600">{message}</p>;
}

export function ErrorState({ message = "Le contenu n'a pas pu être chargé." }: { message?: string }) {
  return <p className="border border-red-200 bg-red-50 p-6 text-sm text-red-800">{message}</p>;
}
