"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type TourStep = {
  icon: LucideIcon;
  title: string;
  text: string;
  points?: string[];
  link?: { href: string; label: string };
};

/** Ouvre la visite guidée depuis n'importe quel bouton « Revoir la visite ». */
export const OPEN_TOUR_EVENT = "bobo-open-tour";

export function openTour() {
  window.dispatchEvent(new Event(OPEN_TOUR_EVENT));
}

function readSeen(key: string) {
  try {
    return window.localStorage.getItem(key) === "vu";
  } catch {
    return true;
  }
}

function writeSeen(key: string) {
  try {
    window.localStorage.setItem(key, "vu");
  } catch {
    /* stockage indisponible : la visite réapparaîtra, sans gêner */
  }
}

/**
 * Visite guidée affichée à la première visite (mémorisée dans ce navigateur),
 * puis à la demande. Clavier : flèches pour avancer, Échap pour fermer.
 */
export function OnboardingTour({ storageKey, steps, label }: { storageKey: string; steps: TourStep[]; label: string }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    writeSeen(storageKey);
    setOpen(false);
  }, [storageKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!readSeen(storageKey)) {
        setIndex(0);
        setOpen(true);
      }
    }, 400);
    const reopen = () => {
      setIndex(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_TOUR_EVENT, reopen);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(OPEN_TOUR_EVENT, reopen);
    };
  }, [storageKey]);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowRight") setIndex((current) => Math.min(steps.length - 1, current + 1));
      if (event.key === "ArrowLeft") setIndex((current) => Math.max(0, current - 1));
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close, steps.length]);

  if (!open) return null;
  const step = steps[index];
  const Icon = step.icon;
  const last = index === steps.length - 1;

  return (
    <div className="onboarding" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div ref={dialogRef} className="onboarding__dialog" role="dialog" aria-modal="true" aria-labelledby="onboarding-title" aria-describedby="onboarding-text" tabIndex={-1}>
        <div className="onboarding__top">
          <p className="onboarding__label">{label} · étape {index + 1} sur {steps.length}</p>
          <button type="button" className="onboarding__close" onClick={close} aria-label="Fermer la visite guidée"><X aria-hidden="true" /></button>
        </div>
        <div className="onboarding__progress" aria-hidden="true"><span style={{ width: `${((index + 1) / steps.length) * 100}%` }} /></div>
        <div className="onboarding__body">
          <span className="onboarding__icon" aria-hidden="true"><Icon /></span>
          <h2 id="onboarding-title">{step.title}</h2>
          <p id="onboarding-text">{step.text}</p>
          {step.points?.length ? <ul>{step.points.map((point) => <li key={point}>{point}</li>)}</ul> : null}
          {step.link ? <Link href={step.link.href} className="onboarding__link" onClick={close}>{step.link.label} <ArrowRight aria-hidden="true" /></Link> : null}
        </div>
        <div className="onboarding__actions">
          {index > 0 ? (
            <button type="button" className="onboarding__btn" onClick={() => setIndex(index - 1)}><ArrowLeft aria-hidden="true" /> Précédent</button>
          ) : (
            <button type="button" className="onboarding__btn onboarding__btn--ghost" onClick={close}>Passer la visite</button>
          )}
          <div className="onboarding__dots" role="tablist" aria-label="Étapes">
            {steps.map((item, position) => (
              <button key={item.title} type="button" role="tab" aria-selected={position === index} aria-label={`Étape ${position + 1} : ${item.title}`} className={position === index ? "is-active" : undefined} onClick={() => setIndex(position)} />
            ))}
          </div>
          <button type="button" className="onboarding__btn onboarding__btn--primary" onClick={() => (last ? close() : setIndex(index + 1))}>
            {last ? "C’est parti" : <>Suivant <ArrowRight aria-hidden="true" /></>}
          </button>
        </div>
      </div>
    </div>
  );
}
