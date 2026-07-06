"use client";

import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "bobo-intro-seen";

export function IntroVideo() {
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // N'afficher qu'à la première ouverture du site dans la session.
    // Lecture sessionStorage impossible côté serveur : la décision d'afficher
    // l'intro se prend donc au montage client, d'où ce setState dans l'effet.
    const seen = sessionStorage.getItem(STORAGE_KEY);
    if (!seen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVisible(true);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    // Empêcher le défilement pendant l'intro.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  const dismiss = () => {
    if (closing) return;
    setClosing(true);
    sessionStorage.setItem(STORAGE_KEY, "1");
    // Laisser le temps à la transition de fondu.
    window.setTimeout(() => setVisible(false), 600);
  };

  if (!visible) return null;

  return (
    <div
      aria-hidden={closing}
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-white transition-opacity duration-500 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
    >
      <video
        ref={videoRef}
        className="h-auto max-h-[30vh] w-auto max-w-[30vw] object-contain"
        src="/bobo-new-open.mp4"
        autoPlay
        muted
        playsInline
        onEnded={dismiss}
        onError={dismiss}
      />
      <button
        type="button"
        onClick={dismiss}
        className="absolute bottom-6 right-6 rounded-full bg-neutral-900/10 px-5 py-2 text-sm font-medium text-neutral-900 backdrop-blur transition hover:bg-neutral-900/20 sm:bottom-8 sm:right-8"
      >
        Passer l&apos;intro
      </button>
    </div>
  );
}
