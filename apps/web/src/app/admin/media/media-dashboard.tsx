"use client";

import { useState } from "react";
import { isValidArticleImageUrl } from "@/lib/article-image";

type MediaArticle = {
  id: string | number;
  title: string;
  image_url?: string | null;
  image_alt?: string | null;
  image_credit?: string | null;
  image_source?: string | null;
};

type ImageForm = {
  url: string;
  alt: string;
  credit: string;
  license: string;
  source: string;
  sourceUrl: string;
  isArchive: boolean;
  rightsConfirmed: boolean;
};

const emptyForm: ImageForm = {
  url: "", alt: "", credit: "", license: "", source: "", sourceUrl: "", isArchive: false, rightsConfirmed: false,
};

export function MediaDashboard({ initialArticles }: { initialArticles: MediaArticle[] }) {
  const [articles, setArticles] = useState(initialArticles);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<ImageForm>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(id: string) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/articles/${encodeURIComponent(id)}/image`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "La mise à jour a échoué.");
      setArticles((current) => current.map((article) => String(article.id) === id ? {
        ...article, image_url: result.url, image_alt: result.alt, image_credit: result.credit, image_source: result.source,
      } : article));
      setEditing(null);
      setForm(emptyForm);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erreur inconnue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {articles.map((article) => {
        const id = String(article.id);
        const isEditing = editing === id;
        return <article key={id} className="min-w-0 overflow-hidden border border-neutral-200 bg-white">
          {article.image_url && isValidArticleImageUrl(article.image_url) ? (
            <div className="aspect-video overflow-hidden bg-neutral-100">
              {/* La médiathèque affiche des URL distantes libres, sans domaine Next prédéfini. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={article.image_url} alt={article.image_alt || "Aperçu de la photographie"} loading="lazy" className="h-full w-full object-cover" />
            </div>
          ) : <div className="flex aspect-video items-center justify-center bg-neutral-50 text-sm text-neutral-600">Aucune photographie</div>}
          <div className="space-y-3 p-4">
            <h2 className="text-base font-semibold leading-snug text-neutral-950">{article.title}</h2>
            <p className="break-words text-xs text-neutral-600">Source : {article.image_source || "non renseignée"}<br />Crédit : {article.image_credit || "non renseigné"}</p>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <a href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(article.title)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center border border-neutral-300 px-3 text-neutral-800 hover:bg-neutral-50">Google Images</a>
              <a href={`https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(article.title)}&title=Special:MediaSearch&type=image`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center border border-neutral-300 px-3 text-neutral-800 hover:bg-neutral-50">Wikimedia</a>
              <button type="button" onClick={() => { setEditing(isEditing ? null : id); setError(null); setForm(emptyForm); }} className="min-h-10 bg-neutral-950 px-3 text-white hover:bg-neutral-800">{isEditing ? "Fermer" : "Remplacer"}</button>
            </div>
            {isEditing ? <form className="space-y-3 border-t border-neutral-200 pt-4" onSubmit={(event) => { event.preventDefault(); void save(id); }}>
              <p className="text-xs leading-5 text-neutral-600">Vérifiez que la photo montre bien le sujet. Une photo d’archive doit être signalée. Google Images sert uniquement à la recherche, pas de preuve de droits.</p>
              <Field label="URL de la photographie" value={form.url} onChange={(url) => setForm({ ...form, url })} type="url" />
              <Field label="Texte alternatif descriptif" value={form.alt} onChange={(alt) => setForm({ ...form, alt })} />
              <Field label="Photographe ou détenteur des droits" value={form.credit} onChange={(credit) => setForm({ ...form, credit })} />
              <Field label="Licence ou autorisation" value={form.license} onChange={(license) => setForm({ ...form, license })} />
              <Field label="Nom de la source" value={form.source} onChange={(source) => setForm({ ...form, source })} />
              <Field label="URL de la page source et des droits" value={form.sourceUrl} onChange={(sourceUrl) => setForm({ ...form, sourceUrl })} type="url" />
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={form.isArchive} onChange={(event) => setForm({ ...form, isArchive: event.target.checked })} />Photo d’archive, distincte de l’événement actuel</label>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" required checked={form.rightsConfirmed} onChange={(event) => setForm({ ...form, rightsConfirmed: event.target.checked })} />J’ai vérifié la pertinence, la résolution et les droits de réutilisation</label>
              {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
              <button type="submit" disabled={loading} className="min-h-11 w-full bg-blue-700 px-4 font-semibold text-white disabled:opacity-50">{loading ? "Enregistrement…" : "Enregistrer la photographie"}</button>
            </form> : null}
          </div>
        </article>;
      })}
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: "text" | "url" }) {
  return <label className="block text-xs font-semibold text-neutral-800">{label}
    <input required type={type} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 block min-h-10 w-full border border-neutral-300 px-3 text-sm font-normal" />
  </label>;
}
