import { categories } from "@/data/mock-categories";
import { adminStatusLabels, articleContentToTextarea } from "@/lib/admin";
import type { Article, ArticleStatus, EditorialBadge } from "@/lib/types";

const statuses = Object.keys(adminStatusLabels) as ArticleStatus[];
const badges: EditorialBadge[] = ["Nouveau", "Mis à jour", "En direct", "Analyse", "Flash", "Vidéo"];

type ArticleFormProps = {
  article?: Article;
  mode: "create" | "edit";
};

export function ArticleForm({ article, mode }: ArticleFormProps) {
  return (
    <form className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
      <div className="space-y-6">
        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-neutral-950">Contenu éditorial</h2>
          <div className="mt-4 grid gap-4 sm:mt-5">
            <Field label="Titre">
              <input name="title" defaultValue={article?.title} className={inputClassName} />
            </Field>
            <Field label="Slug">
              <input name="slug" defaultValue={article?.slug} placeholder="titre-editorial-propre" className={inputClassName} />
            </Field>
            <Field label="Chapô / résumé">
              <textarea name="excerpt" defaultValue={article?.excerpt} rows={4} className={textareaClassName} />
            </Field>
            <Field label="Contenu">
              <textarea
                name="content"
                defaultValue={articleContentToTextarea(article)}
                rows={12}
                placeholder="Contexte&#10;...&#10;&#10;Les faits&#10;...&#10;&#10;Ce qu'il faut retenir&#10;..."
                className={textareaClassName}
              />
            </Field>
          </div>
        </section>

        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-neutral-950">SEO</h2>
          <div className="mt-5 grid gap-4">
            <Field label="Meta title">
              <input name="seoTitle" defaultValue={article?.seoTitle ?? article?.title} className={inputClassName} />
            </Field>
            <Field label="Meta description">
              <textarea name="seoDescription" defaultValue={article?.seoDescription ?? article?.excerpt} rows={3} className={textareaClassName} />
            </Field>
            <Field label="Tags">
              <input name="tags" defaultValue={article?.tags?.join(", ")} placeholder="France, Santé, Météo" className={inputClassName} />
            </Field>
          </div>
        </section>
      </div>

      <aside className="space-y-6">
        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-neutral-950 sm:text-lg">Publication</h2>
          <div className="mt-4 grid gap-4 sm:mt-5">
            <Field label="Catégorie">
              <select name="category" defaultValue={article?.category ?? "france"} className={inputClassName}>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Statut">
              <select name="status" defaultValue={article?.status ?? "draft"} className={inputClassName}>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {adminStatusLabels[status]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date de publication">
              <input name="publishedAt" type="datetime-local" defaultValue={toDateTimeLocal(article?.publishedAt)} className={inputClassName} />
            </Field>
            <Field label="Score éditorial mocké">
              <input name="score" type="number" min="0" max="100" defaultValue={article?.score ?? 80} className={inputClassName} />
            </Field>
            <Field label="Badge">
              <select name="badge" defaultValue={article?.badge ?? ""} className={inputClassName}>
                <option value="">Aucun</option>
                {badges.map((badge) => (
                  <option key={badge} value={badge}>
                    {badge}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold text-neutral-950 sm:text-lg">Image et source</h2>
          <div className="mt-4 grid gap-4 sm:mt-5">
            {article?.imageUrl ? (
              <div className="overflow-hidden border border-neutral-200 bg-neutral-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={article.imageUrl} alt={article.imageAlt ?? article.title} className="h-44 w-full object-cover" />
              </div>
            ) : null}
            <Field label="Image principale">
              <input name="imageUrl" defaultValue={article?.imageUrl} placeholder="/media/image.jpg" className={inputClassName} />
            </Field>
            <Field label="Alt image">
              <input name="imageAlt" defaultValue={article?.imageAlt} className={inputClassName} />
            </Field>
            <Field label="Credit image">
              <input name="imageCredit" defaultValue={article?.imageCredit} className={inputClassName} />
            </Field>
            <Field label="Source image">
              <input name="imageSource" defaultValue={article?.imageSource} className={inputClassName} />
            </Field>
            <Field label="Type image">
              <select name="imageKind" defaultValue={article?.imageKind ?? "fallback"} className={inputClassName}>
                <option value="rss">RSS</option>
                <option value="opengraph">OpenGraph</option>
                <option value="licensed">Licenciee</option>
                <option value="generated">Generee</option>
                <option value="manual">Manuelle</option>
                <option value="fallback">Fallback</option>
              </select>
            </Field>
            <Field label="Image query">
              <input name="imageQuery" placeholder="Sujet image coherent" className={inputClassName} />
            </Field>
            <Field label="Image prompt">
              <textarea name="imagePrompt" rows={4} placeholder="Scene editoriale sans texte, sans logo, sans watermark" className={textareaClassName} />
            </Field>
            <Field label="Source name">
              <input name="sourceName" defaultValue={article?.sourceName} className={inputClassName} />
            </Field>
            <Field label="Source URL">
              <input name="sourceUrl" defaultValue={article?.sourceUrl} className={inputClassName} />
            </Field>
            <div className="grid gap-3">
              <button type="button" className="border border-neutral-300 bg-neutral-50 px-4 py-2 text-sm font-semibold text-neutral-500" disabled>
                Remplacer l&apos;image
              </button>
              <button type="button" className="border border-neutral-300 bg-neutral-50 px-4 py-2 text-sm font-semibold text-neutral-500" disabled>
                Utiliser fallback categorie
              </button>
            </div>
          </div>
        </section>

        <div className="border border-neutral-200 bg-white p-4 sm:p-5">
          <p className="text-sm leading-6 text-neutral-600">
            Enregistrement mocké pour ce MVP. Le formulaire prépare la future persistance base de données.
          </p>
          <button type="button" className="mt-4 w-full bg-neutral-950 px-4 py-3 text-sm font-semibold text-white touch-target">
            {mode === "create" ? "Créer l'article" : "Enregistrer les modifications"}
          </button>
        </div>
      </aside>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-neutral-700">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

function toDateTimeLocal(value?: string) {
  if (!value) {
    return "";
  }

  return value.slice(0, 16);
}

const inputClassName = "h-11 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950";
const textareaClassName = "w-full resize-y border border-neutral-300 px-3 py-2 text-sm leading-6 outline-none focus:border-neutral-950";
