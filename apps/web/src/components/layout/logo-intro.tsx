"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";

const STORAGE_KEY = "bobo-logo-intro-v1";
const INTRO_DURATION_MS = 6_600;
const EXIT_DURATION_MS = 700;
const BOT_USER_AGENT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;

/**
 * Animation de création du logo (≈ 6,6 s) affichée une seule fois, à la toute
 * première visite : tracé de l'hexagone, remplissage, apparition du logo,
 * reflet, puis signature « Bobo News ». Les effets sonores sont synthétisés
 * avec Web Audio (aucun fichier à charger). Si le navigateur bloque le son
 * avant toute interaction, il démarre au premier clic ou à la première touche.
 */
export function LogoIntro() {
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const audioRef = useRef<IntroAudio | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    let seen = true;
    try {
      seen = Boolean(window.localStorage.getItem(STORAGE_KEY));
      if (!seen) window.localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    } catch {
      seen = true;
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (seen || reducedMotion || BOT_USER_AGENT.test(navigator.userAgent) || navigator.webdriver) return;

    // Décision prise au montage client (localStorage indisponible côté serveur).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(true);
  }, []);

  const start = async () => {
    const audio = audioRef.current;
    const withSound = audio ? await audio.start() : false;
    if (!withSound && audio) return false;
    setPlaying(true);
    timers.current.push(
      window.setTimeout(() => setLeaving(true), INTRO_DURATION_MS - EXIT_DURATION_MS),
      window.setTimeout(() => setVisible(false), INTRO_DURATION_MS),
    );
    return true;
  };

  useEffect(() => {
    if (!visible) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    audioRef.current = createIntroAudio();
    // Si le navigateur autorise déjà le son, l'animation démarre seule ;
    // sinon l'écran d'entrée attend un geste qui débloque le son.
    void start();
    const pending = timers.current;

    return () => {
      document.body.style.overflow = previousOverflow;
      pending.forEach((timer) => window.clearTimeout(timer));
      audioRef.current?.close();
      audioRef.current = null;
    };
  }, [visible]);

  if (!visible) return null;

  const enter = () => {
    void audioRef.current?.start().then(() => {
      setPlaying(true);
      timers.current.push(
        window.setTimeout(() => setLeaving(true), INTRO_DURATION_MS - EXIT_DURATION_MS),
        window.setTimeout(() => setVisible(false), INTRO_DURATION_MS),
      );
    });
  };

  const skip = () => {
    setLeaving(true);
    window.setTimeout(() => setVisible(false), 350);
  };

  return (
    <div className={`logo-intro${playing ? " logo-intro--playing" : ""}${leaving ? " logo-intro--leaving" : ""}`} role="presentation">
      <div className="logo-intro__stage" aria-hidden="true">
        <svg className="logo-intro__hex" viewBox="0 0 100 110" aria-hidden="true">
          <defs>
            <linearGradient id="logo-intro-fill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#0b2f8a" />
            </linearGradient>
          </defs>
          <path className="logo-intro__hex-fill" d="M50 3 L95 29 L95 81 L50 107 L5 81 L5 29 Z" fill="url(#logo-intro-fill)" />
          <path className="logo-intro__hex-stroke" d="M50 3 L95 29 L95 81 L50 107 L5 81 L5 29 Z" pathLength={1} />
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo-intro__logo" src="/logo-mark.png" alt="" width={363} height={400} />
        <span className="logo-intro__shine" />
      </div>
      <p className="logo-intro__word" aria-hidden="true">
        {"BOBO NEWS".split("").map((letter, index) => (
          <span key={index} style={{ animationDelay: `${3.6 + index * 0.06}s` }}>
            {letter === " " ? "\u00a0" : letter}
          </span>
        ))}
      </p>
      <p className="logo-intro__tagline" aria-hidden="true">L’actualité, en clair.</p>

      {!playing ? (
        <div className="logo-intro__gate">
          <button type="button" className="logo-intro__enter" onClick={enter} autoFocus>
            <Volume2 aria-hidden="true" className="h-5 w-5" />
            Entrer sur Bobo News
          </button>
          <p>Avec le son pour l’expérience complète.</p>
        </div>
      ) : null}

      <div className="logo-intro__controls">
        <button type="button" onClick={skip}>
          Passer
        </button>
      </div>
    </div>
  );
}

type IntroAudio = {
  start: () => Promise<boolean>;
  isRunning: () => boolean;
  close: () => void;
};

function createIntroAudio(): IntroAudio | null {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;

  const context = new AudioContextClass();
  let scheduled = false;

  const master = context.createGain();
  master.gain.value = 0.55;
  master.connect(context.destination);

  // Chaque effet est placé à son instant dans l'animation ; si le son démarre en
  // retard (déblocage par un clic), seuls les effets encore à venir sont joués.
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    // Les effets sont calés sur le démarrage de l'animation (classe --playing).
    const at = (seconds: number) => context.currentTime + seconds;
    whoosh(context, master, at(0.2), 1.5);
    thump(context, master, at(2.45));
    chime(context, master, at(3.35));
    sparkle(context, master, at(3.7));
  };

  return {
    async start() {
      try {
        if (context.state !== "running") await context.resume();
      } catch {
        return false;
      }
      if (context.state !== "running") return false;
      schedule();
      return true;
    },
    isRunning: () => context.state === "running",
    close: () => {
      window.setTimeout(() => void context.close().catch(() => undefined), 1_500);
    },
  };
}

function whoosh(context: AudioContext, output: AudioNode, start: number, duration: number) {
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

  const noise = context.createBufferSource();
  noise.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(250, start);
  filter.frequency.exponentialRampToValueAtTime(3200, start + duration * 0.85);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.35, start + duration * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  noise.connect(filter).connect(gain).connect(output);
  noise.start(start);
  noise.stop(start + duration);
}

function thump(context: AudioContext, output: AudioNode, start: number) {
  const oscillator = context.createOscillator();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(150, start);
  oscillator.frequency.exponentialRampToValueAtTime(45, start + 0.35);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.9, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
  oscillator.connect(gain).connect(output);
  oscillator.start(start);
  oscillator.stop(start + 0.5);
}

function chime(context: AudioContext, output: AudioNode, start: number) {
  [659.25, 987.77, 1318.51].forEach((frequency, index) => {
    const noteStart = start + index * 0.11;
    const oscillator = context.createOscillator();
    oscillator.type = "triangle";
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.exponentialRampToValueAtTime(0.32, noteStart + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 1.4);
    oscillator.connect(gain).connect(output);
    oscillator.start(noteStart);
    oscillator.stop(noteStart + 1.5);
  });
}

function sparkle(context: AudioContext, output: AudioNode, start: number) {
  for (let i = 0; i < 6; i += 1) {
    const noteStart = start + i * 0.07;
    const oscillator = context.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = 2_000 + i * 260;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, noteStart);
    gain.gain.exponentialRampToValueAtTime(0.06, noteStart + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.25);
    oscillator.connect(gain).connect(output);
    oscillator.start(noteStart);
    oscillator.stop(noteStart + 0.3);
  }
}
