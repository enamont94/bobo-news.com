"use client";

import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowUp, MessageCircle, RotateCcw, X } from "lucide-react";
import type { CategorySlug } from "@/lib/types";

type ArticleAssistantProps = {
  article: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    category: CategorySlug;
  };
};

type Turn = { id: number; question: string; answer?: string; error?: string };

const SUGGESTIONS = ["Résume l’article en 3 points", "Pourquoi est-ce important ?", "Qui sont les acteurs concernés ?", "Que va-t-il se passer ensuite ?"];
const NETWORK_ERROR = "L’assistant ne répond pas. Réessayez dans un instant.";

/**
 * Assistant de lecture : bouton flottant en bas à droite, puis panneau de
 * questions-réponses (feuille en bas d'écran sur mobile, panneau ancré sur
 * ordinateur). Les réponses s'appuient uniquement sur le contenu de l'article.
 */
export function ArticleAssistant({ article }: ArticleAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const titleId = useId();
  const wasOpen = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      if (wasOpen.current) buttonRef.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    // Sur mobile, la feuille couvre la page : on bloque le défilement derrière.
    const isMobile = window.matchMedia("(max-width: 639px)").matches;
    const previousOverflow = document.body.style.overflow;
    const root = document.documentElement;
    // Feuille mobile : la barre de navigation flottante est masquée (elle recouvrait le champ),
    // et la feuille suit la zone visible (clavier ouvert, barre d'adresse de Safari).
    const viewport = window.visualViewport;
    const fitViewport = () => {
      if (!viewport) return;
      root.style.setProperty("--assistant-vv-height", `${Math.round(viewport.height)}px`);
      root.style.setProperty("--assistant-vv-top", `${Math.round(viewport.offsetTop)}px`);
    };
    if (isMobile) {
      document.body.style.overflow = "hidden";
      root.classList.add("assistant-sheet-open");
      fitViewport();
      viewport?.addEventListener("resize", fitViewport);
      viewport?.addEventListener("scroll", fitViewport);
    }
    const focusTimer = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      root.classList.remove("assistant-sheet-open");
      root.style.removeProperty("--assistant-vv-height");
      root.style.removeProperty("--assistant-vv-top");
      viewport?.removeEventListener("resize", fitViewport);
      viewport?.removeEventListener("scroll", fitViewport);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, loading]);

  const ask = async (rawQuestion: string, replaceId?: number) => {
    const text = rawQuestion.trim();
    if (!text || loading) return;
    const id = replaceId ?? nextId.current++;
    const history = turns.filter((turn) => turn.answer && turn.id !== id).map((turn) => ({ question: turn.question, answer: turn.answer }));
    setTurns((current) => (replaceId ? current.map((turn) => (turn.id === id ? { id, question: text } : turn)) : [...current, { id, question: text }]));
    setQuestion("");
    setLoading(true);
    try {
      const response = await fetch("/api/article-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: article.slug, question: text, history }),
      });
      const payload = (await response.json().catch(() => null)) as { ok?: boolean; answer?: string; error?: string } | null;
      setTurns((current) => current.map((turn) => (turn.id === id ? (payload?.ok && payload.answer ? { id, question: text, answer: payload.answer } : { id, question: text, error: payload?.error ?? NETWORK_ERROR }) : turn)));
    } catch {
      setTurns((current) => current.map((turn) => (turn.id === id ? { id, question: text, error: NETWORK_ERROR } : turn)));
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void ask(question);
  };

  // Entrée envoie, Maj + Entrée passe à la ligne.
  const onKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void ask(question);
    }
  };

  return (
    <>
      {!isOpen ? (
        <button
          ref={buttonRef}
          type="button"
          className="article-assistant-fab"
          aria-haspopup="dialog"
          aria-controls="article-assistant-panel"
          onClick={() => setIsOpen(true)}
        >
          <MessageCircle aria-hidden="true" className="h-5 w-5" />
          <span className="article-assistant-fab__long">Une question sur l’article ?</span>
          <span className="article-assistant-fab__short">Question</span>
        </button>
      ) : null}

      {isOpen ? (
        <div className="article-assistant" role="presentation">
          <button type="button" className="article-assistant__backdrop" aria-label="Fermer" tabIndex={-1} onClick={() => setIsOpen(false)} />
          <section id="article-assistant-panel" role="dialog" aria-modal="true" aria-labelledby={titleId} className="article-assistant__panel">
            <header className="article-assistant__header">
              <div className="min-w-0">
                <h2 id={titleId}>Questions sur l’article</h2>
                <p>{article.title}</p>
              </div>
              <button type="button" className="article-assistant__close" aria-label="Fermer l’assistant" onClick={() => setIsOpen(false)}>
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </header>

            <div ref={threadRef} className="article-assistant__thread" aria-live="polite">
              {turns.length === 0 ? (
                <div className="article-assistant__intro">
                  <p>Posez une question : la réponse s’appuie uniquement sur cet article.</p>
                  <div className="article-assistant__suggestions">
                    {SUGGESTIONS.map((suggestion) => (
                      <button key={suggestion} type="button" onClick={() => void ask(suggestion)} disabled={loading}>
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {turns.map((turn) => (
                <div key={turn.id} className="article-assistant__turn">
                  <p className="article-assistant__question">{turn.question}</p>
                  {turn.answer ? <AnswerText text={turn.answer} /> : null}
                  {turn.error ? (
                    <div className="article-assistant__error" role="alert">
                      <p>{turn.error}</p>
                      <button type="button" onClick={() => void ask(turn.question, turn.id)} disabled={loading}>
                        <RotateCcw aria-hidden="true" className="h-4 w-4" />
                        Réessayer
                      </button>
                    </div>
                  ) : null}
                  {!turn.answer && !turn.error ? (
                    <p className="article-assistant__typing" aria-label="Réponse en cours">
                      <span />
                      <span />
                      <span />
                    </p>
                  ) : null}
                </div>
              ))}
            </div>

            <form className="article-assistant__form" onSubmit={onSubmit}>
              <label htmlFor="article-assistant-input" className="sr-only">
                Votre question
              </label>
              <textarea
                id="article-assistant-input"
                ref={inputRef}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={onKeyDown}
                rows={1}
                maxLength={500}
                placeholder="Votre question…"
                enterKeyHint="send"
                autoComplete="off"
              />
              <button type="submit" disabled={loading || !question.trim()} aria-label="Envoyer la question">
                <ArrowUp aria-hidden="true" className="h-5 w-5" />
              </button>
            </form>
            <p className="article-assistant__note">Réponses générées automatiquement à partir de l’article. Vérifiez les points importants dans le texte.</p>
          </section>
        </div>
      ) : null}
    </>
  );
}

/** Rend la réponse en paragraphes et en listes à puces (« - » ou « • »), sans HTML injecté. */
function AnswerText({ text }: { text: string }) {
  const blocks: Array<{ type: "p"; text: string } | { type: "ul"; items: string[] }> = [];
  for (const rawLine of text.split(/\n+/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const bullet = line.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      if (last?.type === "ul") last.items.push(bullet[1]);
      else blocks.push({ type: "ul", items: [bullet[1]] });
    } else {
      blocks.push({ type: "p", text: line });
    }
  }
  return (
    <div className="article-assistant__answer">
      {blocks.map((block, index) =>
        block.type === "p" ? (
          <p key={index}>{block.text}</p>
        ) : (
          <ul key={index}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{item}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
