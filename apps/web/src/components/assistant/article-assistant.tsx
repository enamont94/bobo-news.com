"use client";

import type { FormEvent } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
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

type AssistantStatus = "idle" | "loading" | "success" | "error";

type AssistantSource = {
  name: string;
  url?: string;
};

type ArticleQuestionResponse = {
  ok: boolean;
  answer?: string;
  error?: string;
  fallback?: boolean;
  sources?: AssistantSource[];
};

const GENERIC_ERROR_MESSAGE = "Impossible de repondre pour le moment. Reessayez plus tard.";

export function ArticleAssistant({ article }: ArticleAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [status, setStatus] = useState<AssistantStatus>("idle");
  const [submittedQuestion, setSubmittedQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [responseSources, setResponseSources] = useState<AssistantSource[]>([]);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const answerId = useId();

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

  const fallbackSources = useMemo(
    () =>
      (article.sources ?? [])
        .map((source) => ({
          name: source.sourceName ?? source.title ?? source.url ?? "Source",
          url: source.url,
        }))
        .filter((source, index, list) => source.name && list.findIndex((item) => item.name === source.name && item.url === source.url) === index),
    [article.sources],
  );

  const visibleSources = responseSources.length > 0 ? responseSources : fallbackSources;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion) {
      textareaRef.current?.focus();
      return;
    }

    setStatus("loading");
    setSubmittedQuestion(trimmedQuestion);
    setAnswer("");
    setErrorMessage("");

    try {
      const response = await fetch("/api/article-question", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          slug: article.slug,
          question: trimmedQuestion,
        }),
      });

      const payload = (await safeJson(response)) as ArticleQuestionResponse | undefined;

      if (!response.ok || !payload?.ok || !payload.answer) {
        setStatus("error");
        setErrorMessage(payload?.error ?? GENERIC_ERROR_MESSAGE);
        return;
      }

      setStatus("success");
      setAnswer(payload.answer);
      setResponseSources(payload.sources ?? []);
    } catch {
      setStatus("error");
      setErrorMessage(GENERIC_ERROR_MESSAGE);
    }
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
                  Posez votre question sur cet article pour obtenir une reponse courte basee uniquement sur son contenu.
                </p>
              </div>
              <button
                type="button"
                className="touch-target inline-flex h-10 w-10 items-center justify-center border border-neutral-200 text-neutral-700"
                aria-label="Fermer la fenetre de question"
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
                  maxLength={500}
                  disabled={status === "loading"}
                  className="w-full resize-none border border-neutral-200 px-3 py-3 text-sm leading-6 text-neutral-950 outline-none transition focus:border-neutral-950 disabled:bg-neutral-50"
                  placeholder="Exemple : quels sont les elements cles a retenir ?"
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs leading-5 text-neutral-500">La reponse est generee cote serveur a partir de l&apos;article uniquement.</p>
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    aria-busy={status === "loading"}
                    className="touch-target border border-neutral-950 bg-neutral-950 px-4 py-2 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-80"
                  >
                    {status === "loading" ? "Analyse en cours" : "Envoyer"}
                  </button>
                </div>
              </form>

              <section aria-live="polite" id={answerId} className="space-y-3 border border-neutral-200 p-4">
                <h3 className="text-sm font-semibold text-neutral-950">Reponse</h3>
                {status === "idle" ? (
                  <p className="text-sm leading-6 text-neutral-700">
                    Posez votre question pour obtenir une synthese courte, neutre et limitee aux faits presents dans cet article.
                  </p>
                ) : null}

                {status === "loading" ? (
                  <div className="space-y-3 text-sm leading-6 text-neutral-700">
                    <p className="font-medium text-neutral-950">Question en cours d&apos;analyse :</p>
                    <p className="border-l-2 border-neutral-300 pl-3">{submittedQuestion}</p>
                  </div>
                ) : null}

                {status === "success" ? (
                  <div className="space-y-3 text-sm leading-6 text-neutral-700">
                    <p className="font-medium text-neutral-950">Question :</p>
                    <p className="border-l-2 border-neutral-300 pl-3">{submittedQuestion}</p>
                    <p>{answer}</p>
                  </div>
                ) : null}

                {status === "error" ? <p className="text-sm leading-6 text-neutral-700">{errorMessage}</p> : null}
              </section>

              {visibleSources.length > 0 ? (
                <section className="space-y-3 border border-neutral-200 p-4">
                  <h3 className="text-sm font-semibold text-neutral-950">Sources liees</h3>
                  <ul className="space-y-2 text-sm leading-6 text-neutral-700">
                    {visibleSources.map((source, index) => (
                      <li key={`${source.url ?? source.name}-${index}`}>
                        {source.url ? (
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="underline decoration-neutral-300 underline-offset-4"
                          >
                            {source.name}
                          </a>
                        ) : (
                          <span>{source.name}</span>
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

async function safeJson(response: Response) {
  try {
    return (await response.json()) as unknown;
  } catch {
    return undefined;
  }
}
