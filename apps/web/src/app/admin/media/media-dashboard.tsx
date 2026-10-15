"use client";

import { useState } from "react";
import { isValidArticleImageUrl } from "@/lib/article-image";

export type MediaArticle = {
  id: string;
  title: string;
  image_url?: string | null;
  image_source?: string | null;
  image_credit?: string;
};

export function MediaDashboard({ initialArticles }: { initialArticles: MediaArticle[] }) {
  const [articles, setArticles] = useState(initialArticles);
  const [loading, setLoading] = useState<string | null>(null);

  const fixImage = async (articleId: string) => {
    const url = prompt("Entrez une URL d'image valide (ou laissez vide pour annuler) :");
    if (!url) return;
    
    setLoading(articleId);
    try {
      const res = await fetch(`/api/admin/articles/${articleId}/image`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) throw new Error("Erreur lors de la mise à jour");
      const data = await res.json();
      
      setArticles(prev => prev.map(a => a.id === articleId ? { ...a, image_url: data.url, image_source: "manuel" } : a));
    } catch (err) {
      alert("Erreur : " + (err as Error).message);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {articles.map(article => (
        <div key={article.id} className="border border-neutral-200 bg-white shadow-sm rounded-md overflow-hidden flex flex-col">
          <div className="relative aspect-video bg-neutral-100 border-b border-neutral-200">
             {article.image_url && isValidArticleImageUrl(article.image_url) ? (
               <img src={article.image_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
             ) : (
               <div className="flex items-center justify-center w-full h-full text-neutral-400 text-sm">Aucune image</div>
             )}
          </div>
          <div className="p-4 flex flex-col flex-1">
            <h3 className="font-semibold text-neutral-900 line-clamp-2" title={article.title}>{article.title}</h3>
            <p className="text-xs text-neutral-500 mt-1">Source : {article.image_source || "inconnue"}</p>
            <p className="text-xs text-neutral-500 mt-1 truncate" title={article.image_credit}>Licence : {article.image_credit || "Non renseignée"}</p>
            <div className="mt-4 flex gap-2 mt-auto pt-4">
              <a 
                href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(article.title)}`}
                target="_blank" rel="noreferrer"
                className="text-xs font-semibold px-3 py-1.5 bg-neutral-100 text-neutral-700 rounded hover:bg-neutral-200 text-center flex-1"
              >
                Google
              </a>
              <button 
                onClick={() => fixImage(article.id)}
                disabled={loading === article.id}
                className="text-xs font-semibold px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-center flex-1"
              >
                Remplacer
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

