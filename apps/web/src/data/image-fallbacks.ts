import type { CategorySlug } from "@/lib/types";
import type { EditorialImageTheme } from "@/lib/editorial-theme";

export type ArticleFallbackImage = {
  id: string;
  category: CategorySlug;
  variant: string;
  label: string;
  alt: string;
  credit?: string;
  imageUrl: string;
  className: string;
  accent: string;
  themes: EditorialImageTheme[];
};

type Palette = {
  bg1: string;
  bg2: string;
  ink: string;
  mid: string;
  soft: string;
  accent: string;
};

type VariantDef = {
  id: string;
  variant: string;
  alt: string;
  themes: EditorialImageTheme[];
  scene: (p: Palette) => string;
};

const palettes: Record<CategorySlug, Palette> = {
  france: { bg1: "#eef2f9", bg2: "#dbe4f2", ink: "#1e3a8a", mid: "#3b5ba5", soft: "#b8c9e6", accent: "#1d4ed8" },
  international: { bg1: "#edf4f2", bg2: "#d5e6e2", ink: "#0f5e57", mid: "#2f8079", soft: "#b0d6cf", accent: "#0f766e" },
  tech: { bg1: "#eeeefb", bg2: "#ddd8f4", ink: "#3f1d86", mid: "#6d4bc0", soft: "#c6bdec", accent: "#6d28d9" },
  sport: { bg1: "#eef5ee", bg2: "#d6e8d4", ink: "#14532d", mid: "#2f7a45", soft: "#b4d8b6", accent: "#166534" },
  politique: { bg1: "#f6efee", bg2: "#ecd8d6", ink: "#7f1d1d", mid: "#a3423f", soft: "#e3bdb9", accent: "#991b1b" },
  science: { bg1: "#eef0fa", bg2: "#dbe0f2", ink: "#312e81", mid: "#4f52a8", soft: "#bcc4e8", accent: "#3730a3" },
  culture: { bg1: "#f7f0ea", bg2: "#efdccb", ink: "#7c3a12", mid: "#a55a26", soft: "#e6c9a8", accent: "#b45309" },
};

const categoryLabels: Record<CategorySlug, string> = {
  france: "France",
  international: "International",
  tech: "Tech",
  sport: "Sport",
  politique: "Politique",
  science: "Science",
  culture: "Culture",
};

const containerClass: Record<CategorySlug, { className: string; accent: string }> = {
  france: { className: "from-slate-100 via-white to-blue-100", accent: "bg-blue-900" },
  international: { className: "from-teal-50 via-white to-emerald-100", accent: "bg-teal-800" },
  tech: { className: "from-violet-50 via-white to-indigo-100", accent: "bg-violet-800" },
  sport: { className: "from-emerald-50 via-white to-green-100", accent: "bg-emerald-800" },
  politique: { className: "from-rose-50 via-white to-red-100", accent: "bg-red-800" },
  science: { className: "from-indigo-50 via-white to-slate-100", accent: "bg-indigo-800" },
  culture: { className: "from-amber-50 via-white to-orange-100", accent: "bg-amber-700" },
};

/* ---------------------------------------------------------------------------
 * Scènes éditoriales — chaque catégorie a 5 compositions distinctes, plus
 * riches qu'un simple pictogramme (bâtiments, foules, écrans, cartes...).
 * ------------------------------------------------------------------------- */

const variants: Record<CategorySlug, VariantDef[]> = {
  france: [
    {
      id: "france-institution",
      variant: "institution",
      alt: "Illustration éditoriale : institution française",
      themes: ["politics", "justice"],
      scene: (p) => `
        <g>
          <rect x="150" y="150" width="900" height="70" rx="8" fill="${p.soft}"/>
          <path d="M600 120 190 240h820Z" fill="${p.mid}"/>
          ${columns(260, 240, 8, 90, 250, p)}
          <rect x="230" y="498" width="740" height="26" rx="6" fill="${p.ink}"/>
          <rect x="205" y="524" width="790" height="34" rx="6" fill="${p.mid}" opacity=".85"/>
          <rect x="560" y="150" width="14" height="70" fill="${p.ink}"/>
          <path d="M574 158h70v34h-70Z" fill="${p.accent}"/>
        </g>`,
    },
    {
      id: "france-city",
      variant: "city",
      alt: "Illustration éditoriale : ville française",
      themes: ["society", "economy"],
      scene: (p) => `
        <g>
          ${skyline(p)}
          <path d="M120 560h960" stroke="${p.ink}" stroke-width="4" opacity=".5"/>
          <rect x="120" y="566" width="960" height="60" fill="${p.ink}" opacity=".08"/>
        </g>`,
    },
    {
      id: "france-society",
      variant: "society",
      alt: "Illustration éditoriale : société et services publics",
      themes: ["society", "education", "health"],
      scene: (p) => `
        <g>
          <rect x="360" y="180" width="480" height="250" rx="14" fill="#fff" opacity=".72"/>
          <path d="M360 180h480v40H360Z" fill="${p.mid}"/>
          ${crowd(300, 470, 9, p)}
          <path d="M470 300h260M470 350h200" stroke="${p.soft}" stroke-width="16" stroke-linecap="round"/>
          <circle cx="600" cy="255" r="30" fill="${p.accent}" opacity=".8"/>
        </g>`,
    },
    {
      id: "france-justice",
      variant: "justice",
      alt: "Illustration éditoriale : justice française",
      themes: ["justice"],
      scene: (p) => `
        <g>
          ${columns(240, 250, 7, 90, 230, p)}
          <path d="M600 150v60M540 210h120" stroke="${p.ink}" stroke-width="10" stroke-linecap="round"/>
          <path d="M540 210l-40 70h80Z M660 210l-40 70h80Z" fill="${p.accent}" opacity=".85"/>
          <circle cx="600" cy="150" r="14" fill="${p.ink}"/>
          <rect x="210" y="500" width="780" height="40" rx="8" fill="${p.mid}" opacity=".8"/>
        </g>`,
    },
    {
      id: "france-newsroom",
      variant: "newsroom",
      alt: "Illustration éditoriale : rédaction / média",
      themes: ["media"],
      scene: (p) => `
        <g>
          <rect x="180" y="150" width="840" height="300" rx="14" fill="${p.ink}" opacity=".9"/>
          ${screenGrid(210, 175, 3, 2, p)}
          <rect x="260" y="500" width="680" height="70" rx="10" fill="${p.mid}"/>
          ${crowd(320, 520, 5, p, 0.55)}
          <rect x="300" y="470" width="600" height="18" rx="9" fill="${p.soft}"/>
        </g>`,
    },
  ],
  international: [
    {
      id: "international-summit",
      variant: "summit",
      alt: "Illustration éditoriale : sommet international",
      themes: ["diplomacy"],
      scene: (p) => `
        <g>
          <ellipse cx="600" cy="430" rx="330" ry="110" fill="${p.mid}" opacity=".55"/>
          <ellipse cx="600" cy="405" rx="330" ry="110" fill="#fff" opacity=".7"/>
          ${flags(250, 200, 6, p)}
          ${crowd(360, 380, 6, p, 0.5)}
        </g>`,
    },
    {
      id: "international-worldmap",
      variant: "worldmap",
      alt: "Illustration éditoriale : carte du monde et liaisons",
      themes: ["geopolitics"],
      scene: (p) => `
        <g>
          ${worldDots(p)}
          <path d="M300 300q180 -90 360 30t260 -20" stroke="${p.accent}" stroke-width="6" fill="none" stroke-dasharray="4 14" stroke-linecap="round"/>
          <circle cx="300" cy="300" r="12" fill="${p.accent}"/>
          <circle cx="920" cy="310" r="12" fill="${p.ink}"/>
        </g>`,
    },
    {
      id: "international-defense",
      variant: "defense",
      alt: "Illustration éditoriale : défense et sécurité",
      themes: ["defense"],
      scene: (p) => `
        <g>
          <path d="M600 150l190 60v130c0 130-95 200-190 240-95-40-190-110-190-240V210Z" fill="#fff" opacity=".7" stroke="${p.ink}" stroke-width="8"/>
          <path d="M600 150l190 60v130c0 130-95 200-190 240Z" fill="${p.mid}" opacity=".5"/>
          <path d="M470 360h260M600 250v220" stroke="${p.ink}" stroke-width="10" stroke-linecap="round"/>
          <path d="M180 250q160 40 260 -30M1020 250q-160 40 -260 -30" stroke="${p.accent}" stroke-width="4" fill="none" opacity=".6"/>
          ${flags(210, 470, 3, p)} ${flags(830, 470, 3, p)}
        </g>`,
    },
    {
      id: "international-diplomacy",
      variant: "diplomacy",
      alt: "Illustration éditoriale : diplomatie",
      themes: ["diplomacy", "economy"],
      scene: (p) => `
        <g>
          <rect x="250" y="300" width="700" height="200" rx="20" fill="#fff" opacity=".7"/>
          <path d="M430 400c50 40 130 40 180 0s130-40 180 0" stroke="${p.accent}" stroke-width="14" fill="none" stroke-linecap="round"/>
          ${flags(280, 210, 7, p)}
          <path d="M300 470h600" stroke="${p.ink}" stroke-width="6" opacity=".4"/>
        </g>`,
    },
    {
      id: "international-crisis",
      variant: "crisis",
      alt: "Illustration éditoriale : actualité internationale",
      themes: ["geopolitics", "media"],
      scene: (p) => `
        <g>
          ${worldDots(p, 0.5)}
          <circle cx="640" cy="300" r="18" fill="${p.accent}"/>
          <circle cx="640" cy="300" r="46" fill="none" stroke="${p.accent}" stroke-width="4" opacity=".6"/>
          <circle cx="640" cy="300" r="78" fill="none" stroke="${p.accent}" stroke-width="3" opacity=".35"/>
          <circle cx="360" cy="380" r="10" fill="${p.ink}"/>
          <circle cx="880" cy="240" r="10" fill="${p.ink}"/>
        </g>`,
    },
  ],
  tech: [
    {
      id: "tech-datacenter",
      variant: "datacenter",
      alt: "Illustration éditoriale : centre de données",
      themes: ["software"],
      scene: (p) => `
        <g>
          ${serverRacks(p)}
        </g>`,
    },
    {
      id: "tech-cybersecurity",
      variant: "cybersecurity",
      alt: "Illustration éditoriale : cybersécurité",
      themes: ["cybersecurity"],
      scene: (p) => `
        <g>
          ${circuitBoard(p, 0.55)}
          <path d="M600 170l160 55v140c0 120-85 185-160 220-75-35-160-100-160-220V225Z" fill="#fff" opacity=".78" stroke="${p.ink}" stroke-width="8"/>
          <rect x="545" y="330" width="110" height="90" rx="12" fill="${p.mid}"/>
          <path d="M565 330v-26a35 35 0 0 1 70 0v26" fill="none" stroke="${p.ink}" stroke-width="12"/>
          <circle cx="600" cy="372" r="12" fill="#fff"/>
        </g>`,
    },
    {
      id: "tech-ai",
      variant: "ai",
      alt: "Illustration éditoriale : intelligence artificielle",
      themes: ["ai"],
      scene: (p) => `
        <g>
          ${neuralNet(p)}
          <rect x="520" y="300" width="160" height="120" rx="18" fill="${p.ink}"/>
          <rect x="548" y="330" width="104" height="60" rx="10" fill="${p.accent}" opacity=".9"/>
          <path d="M520 340h-30M680 340h30M520 380h-30M680 380h30" stroke="${p.ink}" stroke-width="8" stroke-linecap="round"/>
        </g>`,
    },
    {
      id: "tech-interface",
      variant: "interface",
      alt: "Illustration éditoriale : interface numérique",
      themes: ["software"],
      scene: (p) => `
        <g>
          <rect x="250" y="170" width="700" height="380" rx="22" fill="#fff" opacity=".82" stroke="${p.ink}" stroke-width="6"/>
          <rect x="250" y="170" width="700" height="52" rx="22" fill="${p.mid}"/>
          <circle cx="288" cy="196" r="9" fill="#fff"/><circle cx="318" cy="196" r="9" fill="#fff" opacity=".7"/>
          <rect x="290" y="260" width="230" height="150" rx="12" fill="${p.soft}"/>
          <rect x="560" y="260" width="330" height="30" rx="9" fill="${p.soft}"/>
          <rect x="560" y="310" width="260" height="30" rx="9" fill="${p.soft}" opacity=".7"/>
          <rect x="290" y="440" width="600" height="70" rx="12" fill="${p.accent}" opacity=".18"/>
        </g>`,
    },
    {
      id: "tech-chip",
      variant: "chip",
      alt: "Illustration éditoriale : puce et matériel",
      themes: ["software"],
      scene: (p) => `
        <g>
          ${circuitBoard(p, 0.8)}
          <rect x="470" y="270" width="260" height="200" rx="18" fill="${p.ink}"/>
          <rect x="510" y="310" width="180" height="120" rx="10" fill="${p.accent}" opacity=".85"/>
          ${chipPins(470, 270, 260, 200, p)}
        </g>`,
    },
  ],
  sport: [
    {
      id: "sport-stadium",
      variant: "stadium",
      alt: "Illustration éditoriale : stade",
      themes: ["football"],
      scene: (p) => `
        <g>
          <ellipse cx="600" cy="470" rx="420" ry="150" fill="${p.mid}" opacity=".4"/>
          <ellipse cx="600" cy="450" rx="360" ry="120" fill="${p.soft}"/>
          <ellipse cx="600" cy="450" rx="360" ry="120" fill="none" stroke="#fff" stroke-width="4"/>
          <path d="M600 330v240M420 450h360" stroke="#fff" stroke-width="4"/>
          <circle cx="600" cy="450" r="46" fill="none" stroke="#fff" stroke-width="4"/>
          ${floodlights(p)}
        </g>`,
    },
    {
      id: "sport-competition",
      variant: "competition",
      alt: "Illustration éditoriale : compétition et trophée",
      themes: ["football", "athletics"],
      scene: (p) => `
        <g>
          <path d="M520 190h160v70c0 90-45 150-80 175-35-25-80-85-80-175Z" fill="${p.accent}" opacity=".9"/>
          <path d="M520 230H400c6 80 45 130 120 145M680 230h120c-6 80-45 130-120 145" fill="none" stroke="${p.ink}" stroke-width="12"/>
          <rect x="565" y="440" width="70" height="60" fill="${p.mid}"/>
          <rect x="470" y="500" width="260" height="34" rx="8" fill="${p.ink}"/>
          ${confetti(p)}
        </g>`,
    },
    {
      id: "sport-motion",
      variant: "motion",
      alt: "Illustration éditoriale : mouvement sportif",
      themes: ["athletics"],
      scene: (p) => `
        <g>
          <path d="M180 520h840" stroke="${p.ink}" stroke-width="4" opacity=".4"/>
          <path d="M180 470h840M180 420h840" stroke="${p.soft}" stroke-width="3"/>
          ${runner(420, p)} ${runner(620, p, 0.85)} ${runner(800, p, 0.7)}
          <path d="M240 300q140 -60 260 20t260 -40" stroke="${p.accent}" stroke-width="6" fill="none" opacity=".5" stroke-linecap="round"/>
        </g>`,
    },
    {
      id: "sport-arena",
      variant: "arena",
      alt: "Illustration éditoriale : salle et tribunes",
      themes: ["athletics"],
      scene: (p) => `
        <g>
          <path d="M200 240h800l-70 200H270Z" fill="${p.soft}"/>
          ${tiers(p)}
          <rect x="360" y="450" width="480" height="120" rx="12" fill="${p.mid}"/>
          <path d="M360 510h480" stroke="#fff" stroke-width="4"/>
        </g>`,
    },
    {
      id: "sport-podium",
      variant: "podium",
      alt: "Illustration éditoriale : podium et médaille",
      themes: ["athletics", "football"],
      scene: (p) => `
        <g>
          <rect x="480" y="360" width="240" height="200" fill="${p.accent}"/>
          <rect x="280" y="420" width="200" height="140" fill="${p.mid}"/>
          <rect x="720" y="440" width="200" height="120" fill="${p.mid}" opacity=".8"/>
          <circle cx="600" cy="250" r="60" fill="none" stroke="${p.ink}" stroke-width="14"/>
          <path d="M600 250l70 -110M600 250l-70 -110" stroke="${p.ink}" stroke-width="12"/>
        </g>`,
    },
  ],
  politique: [
    {
      id: "politique-assembly",
      variant: "assembly",
      alt: "Illustration éditoriale : hémicycle",
      themes: ["politics", "politics-parliament"],
      scene: (p) => `
        <g>
          ${hemicycle(p)}
          <rect x="540" y="470" width="120" height="70" rx="8" fill="${p.ink}"/>
          <path d="M560 470v-30M640 470v-30" stroke="${p.ink}" stroke-width="8"/>
        </g>`,
    },
    {
      id: "politique-podium",
      variant: "podium",
      alt: "Illustration éditoriale : pupitre et micros",
      themes: ["politics", "social-dialogue", "politics-reform"],
      scene: (p) => `
        <g>
          ${flags(250, 180, 7, p)}
          <path d="M470 360h260l-30 200H500Z" fill="#fff" opacity=".8" stroke="${p.ink}" stroke-width="6"/>
          <path d="M540 360l-30 -70M660 360l30 -70" stroke="${p.ink}" stroke-width="8" stroke-linecap="round"/>
          <circle cx="507" cy="282" r="14" fill="${p.accent}"/><circle cx="693" cy="282" r="14" fill="${p.accent}"/>
          <rect x="520" y="410" width="160" height="16" rx="8" fill="${p.soft}"/>
        </g>`,
    },
    {
      id: "politique-documents",
      variant: "documents",
      alt: "Illustration éditoriale : documents et loi",
      themes: ["politics-budget", "economy", "justice", "politics-reform"],
      scene: (p) => `
        <g>
          <rect x="360" y="180" width="330" height="420" rx="14" fill="#fff" opacity=".85" stroke="${p.ink}" stroke-width="6" transform="rotate(-5 525 390)"/>
          <rect x="490" y="150" width="330" height="420" rx="14" fill="${p.soft}" stroke="${p.ink}" stroke-width="6"/>
          <path d="M540 240h230M540 300h230M540 360h150" stroke="${p.ink}" stroke-width="10" stroke-linecap="round" opacity=".55"/>
          <circle cx="720" cy="470" r="46" fill="${p.accent}" opacity=".85"/>
          <path d="M700 470l14 14 26 -30" stroke="#fff" stroke-width="8" fill="none"/>
        </g>`,
    },
    {
      id: "politique-concertation",
      variant: "concertation",
      alt: "Illustration éditoriale : table de concertation et négociation sociale",
      themes: ["social-dialogue", "politics-reform", "society"],
      scene: (p) => `
        <g>
          <ellipse cx="600" cy="420" rx="300" ry="120" fill="${p.mid}" opacity=".45"/>
          <ellipse cx="600" cy="400" rx="300" ry="120" fill="#fff" opacity=".72" stroke="${p.ink}" stroke-width="6"/>
          <rect x="470" y="360" width="120" height="70" rx="8" fill="${p.soft}"/>
          <rect x="640" y="360" width="90" height="60" rx="8" fill="${p.soft}"/>
          ${roundTableFigures(p)}
        </g>`,
    },
    {
      id: "politique-ballot",
      variant: "ballot",
      alt: "Illustration éditoriale : élection et vote",
      themes: ["politics-election", "politics"],
      scene: (p) => `
        <g>
          <rect x="440" y="330" width="320" height="230" rx="14" fill="#fff" opacity=".85" stroke="${p.ink}" stroke-width="6"/>
          <rect x="540" y="318" width="120" height="24" rx="6" fill="${p.ink}"/>
          <rect x="560" y="230" width="90" height="120" rx="8" fill="${p.soft}" transform="rotate(12 605 290)"/>
          <path d="M585 300l16 16 30 -40" stroke="${p.accent}" stroke-width="8" fill="none" transform="rotate(12 605 290)"/>
          <path d="M470 470h260" stroke="${p.mid}" stroke-width="10" stroke-linecap="round"/>
        </g>`,
    },
  ],
  science: [
    {
      id: "science-laboratory",
      variant: "laboratory",
      alt: "Illustration éditoriale : laboratoire",
      themes: ["research", "health"],
      scene: (p) => `
        <g>
          <rect x="230" y="440" width="740" height="30" rx="6" fill="${p.mid}"/>
          <path d="M520 200h60v90l70 150c14 30-6 60-40 60h-120c-34 0-54-30-40-60l70-150Z" fill="#fff" opacity=".8" stroke="${p.ink}" stroke-width="6"/>
          <path d="M540 380h120" stroke="${p.accent}" stroke-width="14" stroke-linecap="round"/>
          <circle cx="740" cy="300" r="34" fill="${p.soft}"/>
          <path d="M370 300v140M340 300h60" stroke="${p.ink}" stroke-width="8" stroke-linecap="round"/>
          <circle cx="370" cy="290" r="26" fill="${p.accent}" opacity=".6"/>
        </g>`,
    },
    {
      id: "science-space",
      variant: "space",
      alt: "Illustration éditoriale : espace",
      themes: ["space"],
      scene: (p) => `
        <g>
          ${stars(p)}
          <circle cx="560" cy="330" r="120" fill="${p.mid}"/>
          <circle cx="560" cy="330" r="120" fill="none" stroke="${p.ink}" stroke-width="6"/>
          <ellipse cx="560" cy="330" rx="230" ry="80" fill="none" stroke="${p.accent}" stroke-width="8" transform="rotate(-18 560 330)"/>
          <circle cx="760" cy="250" r="16" fill="${p.accent}"/>
          <path d="M300 470l40 -18 -10 44Z" fill="${p.ink}"/>
        </g>`,
    },
    {
      id: "science-microscope",
      variant: "microscope",
      alt: "Illustration éditoriale : recherche au microscope",
      themes: ["research", "health"],
      scene: (p) => `
        <g>
          <rect x="360" y="500" width="360" height="30" rx="6" fill="${p.mid}"/>
          <path d="M560 210c60 0 60 90 0 120l-20 60h60l-20 -60" fill="none" stroke="${p.ink}" stroke-width="14" stroke-linecap="round"/>
          <rect x="520" y="390" width="120" height="40" rx="8" fill="${p.soft}"/>
          <path d="M520 500c-40-40-40-120 40-150" fill="none" stroke="${p.ink}" stroke-width="12"/>
          <circle cx="580" cy="230" r="26" fill="${p.accent}"/>
          ${cells(760, 300, p)}
        </g>`,
    },
    {
      id: "science-data",
      variant: "data",
      alt: "Illustration éditoriale : données de recherche",
      themes: ["research"],
      scene: (p) => `
        <g>
          <rect x="250" y="180" width="700" height="360" rx="16" fill="#fff" opacity=".82" stroke="${p.ink}" stroke-width="6"/>
          <path d="M300 470c70 -160 130 -70 190 -140s150 -70 230 60 110 20 130 -60" stroke="${p.accent}" stroke-width="8" fill="none" stroke-linecap="round"/>
          ${bars(320, 470, p)}
          <path d="M300 250h600" stroke="${p.soft}" stroke-width="3"/><path d="M300 360h600" stroke="${p.soft}" stroke-width="3"/>
        </g>`,
    },
    {
      id: "science-climate",
      variant: "climate",
      alt: "Illustration éditoriale : climat et météo",
      themes: ["climate", "weather"],
      scene: (p) => `
        <g>
          <circle cx="600" cy="340" r="150" fill="${p.soft}"/>
          <circle cx="600" cy="340" r="150" fill="none" stroke="${p.ink}" stroke-width="5"/>
          <path d="M470 300q130 -50 260 0M460 380q140 50 280 0" stroke="${p.accent}" stroke-width="8" fill="none" stroke-linecap="round"/>
          <path d="M300 470q80 -40 160 0t160 0 160 0" stroke="${p.mid}" stroke-width="8" fill="none" stroke-linecap="round"/>
          <path d="M780 220a40 40 0 1 1 -2 -1l70 2v34h-90Z" fill="#fff" opacity=".8"/>
        </g>`,
    },
  ],
  culture: [
    {
      id: "culture-stage",
      variant: "stage",
      alt: "Illustration éditoriale : scène et spectacle",
      themes: ["music", "art"],
      scene: (p) => `
        <g>
          <path d="M180 160h180v380H180c40-60 40-320 0-380Z" fill="${p.mid}"/>
          <path d="M1020 160H840v380h180c-40-60-40-320 0-380Z" fill="${p.mid}"/>
          <path d="M600 200l0 0" />
          <ellipse cx="600" cy="470" rx="220" ry="60" fill="${p.accent}" opacity=".3"/>
          <path d="M540 300l120 0 -20 -70h-80Z" fill="${p.accent}"/>
          <path d="M420 200l160 220M780 200l-160 220" stroke="${p.soft}" stroke-width="6" opacity=".7"/>
        </g>`,
    },
    {
      id: "culture-cinema",
      variant: "cinema",
      alt: "Illustration éditoriale : cinéma",
      themes: ["cinema"],
      scene: (p) => `
        <g>
          <rect x="280" y="180" width="640" height="300" rx="16" fill="${p.ink}"/>
          <rect x="320" y="215" width="560" height="180" rx="8" fill="${p.soft}" opacity=".9"/>
          <path d="M560 260v90l90 -45Z" fill="${p.accent}"/>
          ${filmStrip(280, 180, 640, p)}
          ${seats(p)}
        </g>`,
    },
    {
      id: "culture-book",
      variant: "book",
      alt: "Illustration éditoriale : littérature",
      themes: ["literature"],
      scene: (p) => `
        <g>
          <path d="M600 220c-70 -50 -180 -50 -250 -20v300c70 -30 180 -30 250 20Z" fill="#fff" opacity=".85" stroke="${p.ink}" stroke-width="6"/>
          <path d="M600 220c70 -50 180 -50 250 -20v300c-70 -30 -180 -30 -250 20Z" fill="${p.soft}" stroke="${p.ink}" stroke-width="6"/>
          <path d="M600 220v300" stroke="${p.ink}" stroke-width="6"/>
          <path d="M400 280h150M400 330h130M650 280h150M650 330h130" stroke="${p.ink}" stroke-width="8" stroke-linecap="round" opacity=".4"/>
        </g>`,
    },
    {
      id: "culture-music",
      variant: "music",
      alt: "Illustration éditoriale : musique",
      themes: ["music"],
      scene: (p) => `
        <g>
          ${equalizer(p)}
          <circle cx="450" cy="300" r="30" fill="${p.ink}"/><circle cx="700" cy="250" r="30" fill="${p.ink}"/>
          <path d="M480 300V190l250 -40v110" stroke="${p.ink}" stroke-width="12" fill="none"/>
          <circle cx="450" cy="300" r="30" fill="none" stroke="${p.accent}" stroke-width="6"/>
        </g>`,
    },
    {
      id: "culture-museum",
      variant: "museum",
      alt: "Illustration éditoriale : musée et exposition",
      themes: ["art"],
      scene: (p) => `
        <g>
          <path d="M600 160 360 250h480Z" fill="${p.mid}"/>
          ${columns(400, 250, 5, 66, 210, p)}
          <rect x="470" y="300" width="90" height="110" rx="6" fill="#fff" opacity=".8" stroke="${p.ink}" stroke-width="4"/>
          <rect x="640" y="300" width="90" height="110" rx="6" fill="${p.accent}" opacity=".7" stroke="${p.ink}" stroke-width="4"/>
          <rect x="350" y="480" width="500" height="34" rx="6" fill="${p.ink}"/>
        </g>`,
    },
  ],
};

/* ------------------------------- Primitives ------------------------------- */

function columns(x: number, y: number, count: number, gap: number, height: number, p: Palette) {
  let out = "";
  for (let i = 0; i < count; i += 1) {
    const cx = x + i * gap;
    out += `<rect x="${cx}" y="${y}" width="42" height="${height}" rx="6" fill="#fff" opacity=".85"/><rect x="${cx}" y="${y}" width="42" height="12" fill="${p.mid}"/>`;
  }
  return out;
}

function skyline(p: Palette) {
  const blocks = [
    [130, 360, 150, 220], [300, 280, 120, 300], [440, 330, 100, 250], [560, 240, 150, 340],
    [730, 310, 120, 270], [870, 270, 140, 310], [1030, 350, 60, 230],
  ];
  return blocks
    .map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${i % 2 ? p.mid : p.soft}" opacity="${i % 2 ? 0.75 : 0.9}"/>${windows(x, y, w, h, p)}`)
    .join("");
}

function windows(x: number, y: number, w: number, h: number, p: Palette) {
  let out = "";
  for (let cy = y + 24; cy < y + h - 20; cy += 40) {
    for (let cx = x + 16; cx < x + w - 16; cx += 34) {
      out += `<rect x="${cx}" y="${cy}" width="16" height="20" rx="2" fill="${p.ink}" opacity=".22"/>`;
    }
  }
  return out;
}

function crowd(x: number, y: number, count: number, p: Palette, scale = 1) {
  let out = "";
  for (let i = 0; i < count; i += 1) {
    const cx = x + i * (58 * scale);
    const r = 22 * scale;
    out += `<circle cx="${cx}" cy="${y}" r="${r}" fill="${p.mid}"/><path d="M${cx - r * 1.4} ${y + 90 * scale}c0 -${60 * scale} ${r * 1.4} -${70 * scale} ${r * 1.4} -${70 * scale}s${r * 1.4} ${10 * scale} ${r * 1.4} ${70 * scale}Z" fill="${p.mid}" opacity=".9"/>`;
  }
  return out;
}

function flags(x: number, y: number, count: number, p: Palette) {
  let out = "";
  for (let i = 0; i < count; i += 1) {
    const cx = x + i * 100;
    out += `<rect x="${cx}" y="${y}" width="6" height="130" fill="${p.ink}"/><path d="M${cx + 6} ${y}h64v40h-64Z" fill="${i % 2 ? p.accent : p.mid}"/>`;
  }
  return out;
}

function worldDots(p: Palette, opacity = 0.7) {
  let out = `<rect x="180" y="170" width="840" height="330" rx="18" fill="#fff" opacity="${opacity * 0.4}"/>`;
  for (let y = 200; y < 480; y += 26) {
    for (let x = 220; x < 990; x += 26) {
      const n = Math.sin(x * 0.9) * Math.cos(y * 1.3);
      if (n > 0.15) {
        out += `<circle cx="${x}" cy="${y}" r="6" fill="${p.mid}" opacity="${opacity}"/>`;
      }
    }
  }
  return out;
}

function serverRacks(p: Palette) {
  let out = "";
  for (let i = 0; i < 5; i += 1) {
    const x = 230 + i * 150;
    out += `<rect x="${x}" y="200" width="110" height="360" rx="10" fill="${p.ink}" opacity="${0.85 - i * 0.06}"/>`;
    for (let uy = 220; uy < 540; uy += 34) {
      out += `<rect x="${x + 12}" y="${uy}" width="86" height="22" rx="4" fill="${p.soft}" opacity=".5"/><circle cx="${x + 90}" cy="${uy + 11}" r="4" fill="${i % 2 ? p.accent : "#fff"}"/>`;
    }
  }
  return out;
}

function circuitBoard(p: Palette, opacity = 1) {
  let out = `<g opacity="${opacity * 0.5}">`;
  for (let i = 0; i < 6; i += 1) {
    const y = 200 + i * 60;
    out += `<path d="M200 ${y}h${200 + i * 40}v40" stroke="${p.mid}" stroke-width="4" fill="none"/><circle cx="200" cy="${y}" r="8" fill="${p.accent}"/>`;
    out += `<path d="M1000 ${y}h-${180 + i * 30}v-40" stroke="${p.mid}" stroke-width="4" fill="none"/><circle cx="1000" cy="${y}" r="8" fill="${p.accent}"/>`;
  }
  return `${out}</g>`;
}

function chipPins(x: number, y: number, w: number, h: number, p: Palette) {
  let out = "";
  for (let i = 0; i < 8; i += 1) {
    const px = x + 20 + i * ((w - 40) / 7);
    out += `<rect x="${px}" y="${y - 24}" width="10" height="24" fill="${p.mid}"/><rect x="${px}" y="${y + h}" width="10" height="24" fill="${p.mid}"/>`;
  }
  for (let i = 0; i < 6; i += 1) {
    const py = y + 20 + i * ((h - 40) / 5);
    out += `<rect x="${x - 24}" y="${py}" width="24" height="10" fill="${p.mid}"/><rect x="${x + w}" y="${py}" width="24" height="10" fill="${p.mid}"/>`;
  }
  return out;
}

function neuralNet(p: Palette) {
  const layers = [
    [230, [240, 340, 440]],
    [430, [260, 380]],
    [770, [260, 380]],
    [970, [240, 340, 440]],
  ] as Array<[number, number[]]>;
  let edges = "";
  let nodes = "";
  for (let l = 0; l < layers.length; l += 1) {
    const [x, ys] = layers[l];
    for (const y of ys) {
      nodes += `<circle cx="${x}" cy="${y}" r="16" fill="${p.mid}"/>`;
      if (l < layers.length - 1) {
        const [nx, nys] = layers[l + 1];
        for (const ny of nys) {
          edges += `<path d="M${x} ${y}L${nx} ${ny}" stroke="${p.soft}" stroke-width="2.5" opacity=".7"/>`;
        }
      }
    }
  }
  return `${edges}${nodes}`;
}

function floodlights(p: Palette) {
  return `<g>
    <rect x="250" y="180" width="10" height="120" fill="${p.ink}"/><rect x="224" y="160" width="62" height="28" rx="4" fill="${p.mid}"/>
    <rect x="940" y="180" width="10" height="120" fill="${p.ink}"/><rect x="914" y="160" width="62" height="28" rx="4" fill="${p.mid}"/>
    <path d="M255 188l180 120M945 188l-180 120" stroke="#fff" stroke-width="20" opacity=".18"/>
  </g>`;
}

function confetti(p: Palette) {
  let out = "";
  const cols = [p.accent, p.mid, p.soft];
  for (let i = 0; i < 16; i += 1) {
    const x = 300 + ((i * 97) % 600);
    const y = 190 + ((i * 53) % 220);
    out += `<rect x="${x}" y="${y}" width="14" height="14" rx="3" fill="${cols[i % 3]}" opacity=".8" transform="rotate(${(i * 40) % 360} ${x} ${y})"/>`;
  }
  return out;
}

function runner(x: number, p: Palette, opacity = 1) {
  return `<g opacity="${opacity}"><circle cx="${x}" cy="360" r="24" fill="${p.ink}"/><path d="M${x} 384l-30 70M${x} 384l40 40M${x - 6} 410l-40 30M${x + 4} 410l50 20" stroke="${p.ink}" stroke-width="16" stroke-linecap="round"/></g>`;
}

function tiers(p: Palette) {
  let out = "";
  for (let i = 0; i < 4; i += 1) {
    out += `<path d="M${230 + i * 26} ${260 + i * 34}h${740 - i * 52}" stroke="${i % 2 ? p.mid : p.ink}" stroke-width="12" opacity=".4"/>`;
  }
  return out;
}

function roundTableFigures(p: Palette) {
  // Silhouettes assises réparties autour d'une table ovale (négociation / concertation).
  const seats = [
    [340, 330], [470, 300], [600, 288], [730, 300], [860, 330],
    [400, 470], [540, 500], [660, 500], [800, 470],
  ];
  return seats
    .map(([x, y]) => {
      const back = y < 400;
      const r = back ? 26 : 30;
      const bodyY = back ? y - 70 : y + 30;
      const sweep = back ? 1 : 0;
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${p.ink}" opacity="${back ? 0.75 : 0.9}"/><path d="M${x - r * 1.5} ${bodyY}a${r * 1.5} ${r * 1.5} 0 0 ${sweep} ${r * 3} 0Z" fill="${p.mid}" opacity="${back ? 0.7 : 0.85}"/>`;
    })
    .join("");
}

function hemicycle(p: Palette) {
  let out = "";
  for (let i = 0; i < 5; i += 1) {
    const r = 120 + i * 55;
    out += `<path d="M${600 - r} 470a${r} ${r} 0 0 1 ${r * 2} 0" fill="none" stroke="${i % 2 ? p.mid : p.soft}" stroke-width="26"/>`;
  }
  for (let i = 0; i < 5; i += 1) {
    const r = 120 + i * 55;
    for (let a = 20; a <= 160; a += 20) {
      const rad = (a * Math.PI) / 180;
      const cx = 600 - Math.cos(rad) * r;
      const cy = 470 - Math.sin(rad) * r;
      out += `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="7" fill="${p.accent}" opacity=".8"/>`;
    }
  }
  return out;
}

function stars(p: Palette) {
  let out = "";
  for (let i = 0; i < 26; i += 1) {
    const x = 200 + ((i * 137) % 820);
    const y = 150 + ((i * 71) % 380);
    const r = (i % 3) + 2;
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 4 ? p.soft : p.accent}" opacity=".8"/>`;
  }
  return out;
}

function cells(x: number, y: number, p: Palette) {
  let out = `<circle cx="${x}" cy="${y}" r="70" fill="#fff" opacity=".7" stroke="${p.ink}" stroke-width="4"/>`;
  for (let i = 0; i < 5; i += 1) {
    const cx = x - 30 + ((i * 37) % 60);
    const cy = y - 20 + ((i * 29) % 50);
    out += `<circle cx="${cx}" cy="${cy}" r="12" fill="${p.accent}" opacity=".7"/>`;
  }
  return out;
}

function bars(x: number, y: number, p: Palette) {
  let out = "";
  const heights = [60, 110, 80, 150, 120, 190, 140];
  for (let i = 0; i < heights.length; i += 1) {
    out += `<rect x="${x + i * 80}" y="${y - heights[i]}" width="44" height="${heights[i]}" rx="6" fill="${i % 2 ? p.mid : p.soft}" opacity=".85"/>`;
  }
  return out;
}

function filmStrip(x: number, y: number, w: number, p: Palette) {
  let out = "";
  for (let cx = x + 20; cx < x + w - 10; cx += 44) {
    out += `<rect x="${cx}" y="${y + 8}" width="22" height="18" rx="3" fill="${p.soft}" opacity=".6"/><rect x="${cx}" y="${y + 260}" width="22" height="18" rx="3" fill="${p.soft}" opacity=".6"/>`;
  }
  return out;
}

function seats(p: Palette) {
  let out = "";
  for (let r = 0; r < 2; r += 1) {
    for (let i = 0; i < 9; i += 1) {
      out += `<rect x="${300 + i * 68}" y="${510 + r * 40}" width="50" height="30" rx="8" fill="${p.mid}" opacity="${0.8 - r * 0.2}"/>`;
    }
  }
  return out;
}

function equalizer(p: Palette) {
  let out = "";
  const heights = [70, 130, 90, 170, 110, 200, 120, 150, 80];
  for (let i = 0; i < heights.length; i += 1) {
    out += `<rect x="${300 + i * 68}" y="${520 - heights[i]}" width="40" height="${heights[i]}" rx="8" fill="${i % 2 ? p.accent : p.mid}" opacity=".85"/>`;
  }
  return out;
}

function screenGrid(x: number, y: number, cols: number, rows: number, p: Palette) {
  let out = "";
  const w = 240;
  const h = 120;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      out += `<rect x="${x + c * (w + 16)}" y="${y + r * (h + 14)}" width="${w}" height="${h}" rx="8" fill="${p.soft}" opacity="${0.5 + ((r + c) % 2) * 0.2}"/>`;
    }
  }
  return out;
}

/* ------------------------------- Assembly --------------------------------- */

function buildSvg(p: Palette, scene: string, index: number) {
  const glow = [
    `<radialGradient id="g" cx="30%" cy="24%" r="80%"><stop offset="0%" stop-color="#fff" stop-opacity=".8"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="g" cx="72%" cy="20%" r="85%"><stop offset="0%" stop-color="#fff" stop-opacity=".75"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="g" cx="50%" cy="10%" r="90%"><stop offset="0%" stop-color="#fff" stop-opacity=".7"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
  ][index % 3];

  const grid = Array.from({ length: 11 }, (_, i) => `<path d="M${120 * i} 0v720" stroke="${p.ink}" stroke-width="1"/>`).join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="s" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient>
      ${glow}
      <linearGradient id="sc" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="55%" stop-color="${p.ink}" stop-opacity="0"/><stop offset="100%" stop-color="${p.ink}" stop-opacity=".22"/></linearGradient>
    </defs>
    <rect width="1200" height="720" fill="url(#s)"/>
    <rect width="1200" height="720" fill="url(#g)"/>
    <g opacity=".05">${grid}</g>
    <rect x="0" y="560" width="1200" height="160" fill="${p.ink}" opacity=".05"/>
    ${scene}
    <rect width="1200" height="720" fill="url(#sc)"/>
  </svg>`.replace(/\s{2,}/g, " ").replace(/>\s+</g, "><").trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function build(): Record<CategorySlug, ArticleFallbackImage[]> {
  const entries = (Object.keys(variants) as CategorySlug[]).map((category) => {
    const palette = palettes[category];
    const { className, accent } = containerClass[category];
    const list = variants[category].map((def, index) => ({
      id: def.id,
      category,
      variant: def.variant,
      label: categoryLabels[category],
      alt: def.alt,
      className,
      accent,
      themes: def.themes,
      imageUrl: buildSvg(palette, def.scene(palette), index),
    }));
    return [category, list] as const;
  });

  return Object.fromEntries(entries) as Record<CategorySlug, ArticleFallbackImage[]>;
}

export const imageFallbacks: Record<CategorySlug, ArticleFallbackImage[]> = build();

export function getFallbacksForCategory(category: CategorySlug) {
  return imageFallbacks[category] ?? imageFallbacks.france;
}
