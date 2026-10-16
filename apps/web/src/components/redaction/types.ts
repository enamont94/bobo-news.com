export type Submission = {
  id: string;
  writerId: string;
  writerName?: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  imageUrl: string | null;
  imageCredit: string | null;
  imageAlt: string | null;
  videoUrl: string | null;
  videoKind: string | null;
  status: "draft" | "submitted" | "changes_requested" | "published" | "rejected";
  reviewNote: string | null;
  articleSlug: string | null;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  publishedAt: string | null;
  characterCount: number;
};

export const MIN_ARTICLE_CHARACTERS = 5000;

export const STATUS_LABELS: Record<Submission["status"], string> = {
  draft: "Brouillon",
  submitted: "En relecture",
  changes_requested: "Modifications demandées",
  published: "Publié",
  rejected: "Refusé",
};

export function formatDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).format(date) : "";
}

export function submissionChecklist(item: Pick<Submission, "title" | "excerpt" | "content" | "imageUrl" | "imageCredit">) {
  return [
    { label: "Titre d’au moins 15 caractères", ok: item.title.trim().length >= 15 },
    { label: "Chapô d’au moins 60 caractères", ok: item.excerpt.trim().length >= 60 },
    { label: `Texte d’au moins ${MIN_ARTICLE_CHARACTERS.toLocaleString("fr-FR")} caractères`, ok: item.content.trim().length >= MIN_ARTICLE_CHARACTERS },
    { label: "Photo principale", ok: Boolean(item.imageUrl) },
    { label: "Crédit de la photo", ok: Boolean(item.imageUrl && item.imageCredit?.trim()) },
  ];
}
