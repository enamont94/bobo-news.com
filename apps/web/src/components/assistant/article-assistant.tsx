"use client";

import type { FormEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArticleSource, CategorySlug } from "@/lib/types";

type ArticleAssistantProps = {
  article: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    category: CategorySlug;
    sources?: ArticleSource[];
  };
};

export function ArticleAssistant({ article }: ArticleAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [submittedQuestion, setSubmittedQuestion] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const originalOverflow = document.body.style.overflow;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
      }
    };

    const timeoutId = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(timeoutId);
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      buttonRef.current?.focus();
    }
  }, [isOpen]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!question.trim()) {
      textareaRef.current?.focus();
      return;
    }

    setSubmittedQuestion(question.trim());
    setQuestion("");
  };

  return (
    <>
      <aside className="fixed bottom-4 right-4 z-40 sm:bottom-5 sm:right-5">
        <button
          ref={buttonRef}
          type="button"
          className="touch-target flex max-w-[calc(100vw-2rem)] items-center gap-3 border border-neutral-950 bg-white px-4 py-3 text-sm font-semibold text-neutral-950 shadow-sm"
          aria-label="Poser une question sur cet article"
          aria-expanded={isOpen}
          aria-controls="article-question-panel"
          onClick={() => setIsOpen(true)}
        >
          <MessageCircle aria-hidden="true" className="h-5 w-5" />
          <span className="hidden sm:inline">Poser une question sur cet article</span>
          <span className="sm:hidden">Question</span>
        </button>
      </aside>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/20 p-3 sm:items-stretch sm:justify-end sm:p-4">
          <div
            id="article-question-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            className={cn(
              "flex w-full max-w-2xl flex-col overflow-hidden border border-neutral-200 bg-white shadow-xl",
              "max-h-[min(78vh,720px)] sm:max-h-none sm:w-[420px]",
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-neutral-500">Article</p>
                <h2 id={titleId} className="mt-1 text-lg font-semibold leading-tight text-neutral-950">
                  {article.title}
                </h2>
                <p id={descriptionId} className="mt-2 text-sm leading-6 text-neutral-600">
                  Posez votre question sur cet article. La réponse automatique arrive bientôt.
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                className="touch-target inline-flex h-10 w-10 items-center justify-center border border-neutral-200 text-neutral-700"
                aria-label="Fermer la fenêtre de question"
                onClick={() => setIsOpen(false)}
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
              <section className="space-y-3 border border-neutral-200 bg-neutral-50 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-600">
                  <span className="border border-neutral-200 bg-white px-2 py-1 uppercase tracking-[0.08em]">
                    {article.category}
                  </span>
                  <span className="border border-neutral-200 bg-white px-2 py-1">{article.slug}</span>
                </div>
                <p className="text-sm leading-6 text-neutral-700">{article.excerpt}</p>
              </section>

              <form className="space-y-4" onSubmit={handleSubmit}>
                <label htmlFor="article-question-input" className="block text-sm font-semibold text-neutral-950">
                  Votre question
                </label>
                <textarea
                  id="article-question-input"
                  ref={textareaRef}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  rows={5}
                  className="w-full resize-none border border-neutral-200 px-3 py-3 text-sm leading-6 text-neutral-950 outline-none transition focus:border-neutral-950"
                  placeholder="Exemple : quels sont les éléments clés à retenir ?"
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs leading-5 text-neutral-500">Aucun envoi externe n’est effectué dans cette version.</p>
                  <button
                    type="submit"
                    className="touch-target border border-neutral-950 bg-neutral-950 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Envoyer
                  </button>
                </div>
              </form>

              <section className="space-y-3 border border-neutral-200 p-4">
                <h3 className="text-sm font-semibold text-neutral-950">Réponse</h3>
                {submittedQuestion ? (
                  <div className="space-y-3 text-sm leading-6 text-neutral-700">
                    <p className="font-medium text-neutral-950">Question prise en compte :</p>
                    <p className="border-l-2 border-neutral-300 pl-3 text-neutral-700">{submittedQuestion}</p>
                    <p>
                      La réponse automatique sur cet article arrive bientôt. Votre question a bien été prise en compte côté
                      interface.
                    </p>
                  </div>
                ) : (
                  <p className="text-sm leading-6 text-neutral-700">
                    Cette fonctionnalité sera bientôt disponible. En attendant, vous pouvez consulter les sources liées à
                    l’article.
                  </p>
                )}
              </section>

              {article.sources?.length ? (
                <section className="space-y-3 border border-neutral-200 p-4">
                  <h3 className="text-sm font-semibold text-neutral-950">Sources liées à l’article</h3>
                  <ul className="space-y-2 text-sm leading-6 text-neutral-700">
                    {article.sources.map((source, index) => (
                      <li key={`${source.url ?? source.title ?? "source"}-${index}`}>
                        {source.url ? (
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="underline decoration-neutral-300 underline-offset-4"
                          >
                            {source.sourceName ?? source.title ?? source.url}
                          </a>
                        ) : (
                          <span>{source.sourceName ?? source.title ?? "Source"}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
