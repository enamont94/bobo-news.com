import type { CategorySlug } from "@/lib/types";

export type ImageFallbackVariant =
  | "institution"
  | "city"
  | "society"
  | "globe"
  | "diplomacy"
  | "map"
  | "data"
  | "circuit"
  | "interface"
  | "stadium"
  | "motion"
  | "competition"
  | "assembly"
  | "podium"
  | "documents"
  | "laboratory"
  | "space"
  | "science-data"
  | "stage"
  | "cinema"
  | "book";

export type ArticleFallbackImage = {
  id: string;
  category: CategorySlug;
  variant: ImageFallbackVariant;
  label: string;
  alt: string;
  credit?: string;
  imageUrl: string;
  className: string;
  accent: string;
};

type FallbackConfig = Omit<ArticleFallbackImage, "imageUrl"> & {
  background: string;
  foreground: string;
  detail: string;
  shapes: string;
};

const fallbackConfigs: Record<CategorySlug, FallbackConfig[]> = {
  france: [
    {
      id: "france-institution",
      category: "france",
      variant: "institution",
      label: "France",
      alt: "Illustration editoriale France, batiment institutionnel",
      className: "from-slate-100 via-white to-blue-100",
      accent: "bg-blue-900",
      background: "#eff6ff",
      foreground: "#1d4ed8",
      detail: "#93c5fd",
      shapes: `<path d="M210 285 600 150l390 135H210Z" fill="#dbeafe" stroke="#1d4ed8" stroke-width="12" stroke-linejoin="round"/><rect x="280" y="285" width="80" height="235" rx="14" fill="#fff" stroke="#1d4ed8" stroke-width="10"/><rect x="450" y="285" width="80" height="235" rx="14" fill="#fff" stroke="#1d4ed8" stroke-width="10"/><rect x="620" y="285" width="80" height="235" rx="14" fill="#fff" stroke="#1d4ed8" stroke-width="10"/><rect x="790" y="285" width="80" height="235" rx="14" fill="#fff" stroke="#1d4ed8" stroke-width="10"/><rect x="230" y="520" width="740" height="42" rx="12" fill="#bfdbfe"/>`,
    },
    {
      id: "france-city",
      category: "france",
      variant: "city",
      label: "France",
      alt: "Illustration editoriale France, rue et ville",
      className: "from-slate-100 via-white to-blue-100",
      accent: "bg-blue-900",
      background: "#f8fafc",
      foreground: "#1e40af",
      detail: "#bfdbfe",
      shapes: `<rect x="140" y="330" width="145" height="245" rx="16" fill="#dbeafe"/><rect x="330" y="250" width="180" height="325" rx="18" fill="#bfdbfe"/><rect x="560" y="300" width="190" height="275" rx="18" fill="#93c5fd"/><rect x="800" y="220" width="230" height="355" rx="20" fill="#dbeafe"/><path d="M110 590h980" stroke="#1e40af" stroke-width="16" stroke-linecap="round"/><path d="M610 590c-25-85-12-170 38-255" stroke="#1e40af" stroke-width="10" stroke-linecap="round" opacity=".35"/>`,
    },
    {
      id: "france-society",
      category: "france",
      variant: "society",
      label: "France",
      alt: "Illustration editoriale France, services publics et societe",
      className: "from-slate-100 via-white to-blue-100",
      accent: "bg-blue-900",
      background: "#eff6ff",
      foreground: "#1d4ed8",
      detail: "#bfdbfe",
      shapes: `<circle cx="420" cy="270" r="70" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="10"/><circle cx="600" cy="245" r="82" fill="#dbeafe" stroke="#1d4ed8" stroke-width="10"/><circle cx="780" cy="270" r="70" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="10"/><path d="M300 560c25-120 105-175 200-175h200c95 0 175 55 200 175" fill="#dbeafe" stroke="#1d4ed8" stroke-width="12" stroke-linejoin="round"/><path d="M520 415h160M600 335v160" stroke="#1d4ed8" stroke-width="18" stroke-linecap="round"/>`,
    },
  ],
  international: [
    {
      id: "international-globe",
      category: "international",
      variant: "globe",
      label: "International",
      alt: "Illustration editoriale International, globe",
      className: "from-cyan-50 via-white to-emerald-100",
      accent: "bg-emerald-700",
      background: "#ecfeff",
      foreground: "#0f766e",
      detail: "#99f6e4",
      shapes: `<circle cx="600" cy="360" r="205" fill="#fff" fill-opacity=".74" stroke="#0f766e" stroke-width="16"/><ellipse cx="600" cy="360" rx="205" ry="82" stroke="#0f766e" stroke-width="12" fill="none" opacity=".7"/><ellipse cx="600" cy="360" rx="108" ry="205" stroke="#0f766e" stroke-width="12" fill="none" opacity=".7"/><path d="M395 360h410M450 250c95 58 205 58 300 0M450 470c95-58 205-58 300 0" stroke="#14b8a6" stroke-width="12" stroke-linecap="round"/>`,
    },
    {
      id: "international-diplomacy",
      category: "international",
      variant: "diplomacy",
      label: "International",
      alt: "Illustration editoriale International, diplomatie",
      className: "from-cyan-50 via-white to-emerald-100",
      accent: "bg-emerald-700",
      background: "#f0fdfa",
      foreground: "#0f766e",
      detail: "#99f6e4",
      shapes: `<rect x="250" y="305" width="700" height="235" rx="28" fill="#ccfbf1" stroke="#0f766e" stroke-width="12"/><circle cx="405" cy="280" r="48" fill="#fff" stroke="#0f766e" stroke-width="10"/><circle cx="600" cy="250" r="56" fill="#fff" stroke="#0f766e" stroke-width="10"/><circle cx="795" cy="280" r="48" fill="#fff" stroke="#0f766e" stroke-width="10"/><path d="M350 395h500M410 455h380" stroke="#0f766e" stroke-width="14" stroke-linecap="round"/><path d="M505 345c45 38 145 38 190 0" stroke="#14b8a6" stroke-width="12" stroke-linecap="round"/>`,
    },
    {
      id: "international-map",
      category: "international",
      variant: "map",
      label: "International",
      alt: "Illustration editoriale International, carte geographique",
      className: "from-cyan-50 via-white to-emerald-100",
      accent: "bg-emerald-700",
      background: "#ecfeff",
      foreground: "#0f766e",
      detail: "#a7f3d0",
      shapes: `<path d="M215 210 455 150l195 70 335-55v365l-335 55-195-70-240 60V210Z" fill="#fff" fill-opacity=".82" stroke="#0f766e" stroke-width="12" stroke-linejoin="round"/><path d="M455 150v365M650 220v365" stroke="#0f766e" stroke-width="10" opacity=".55"/><path d="M310 360c80-95 190-80 260-20s150 60 275-45" stroke="#14b8a6" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="785" cy="300" r="24" fill="#0f766e"/>`,
    },
  ],
  tech: [
    {
      id: "tech-data",
      category: "tech",
      variant: "data",
      label: "Tech",
      alt: "Illustration editoriale Tech, donnees et serveurs",
      className: "from-neutral-100 via-sky-50 to-violet-100",
      accent: "bg-violet-700",
      background: "#f5f3ff",
      foreground: "#6d28d9",
      detail: "#93c5fd",
      shapes: `<rect x="280" y="185" width="640" height="390" rx="30" fill="#fff" fill-opacity=".82" stroke="#6d28d9" stroke-width="12"/><rect x="350" y="250" width="500" height="58" rx="14" fill="#dbeafe"/><rect x="350" y="342" width="500" height="58" rx="14" fill="#e0e7ff"/><rect x="350" y="434" width="500" height="58" rx="14" fill="#dbeafe"/><circle cx="800" cy="279" r="16" fill="#6d28d9"/><circle cx="800" cy="371" r="16" fill="#38bdf8"/><circle cx="800" cy="463" r="16" fill="#6d28d9"/>`,
    },
    {
      id: "tech-circuit",
      category: "tech",
      variant: "circuit",
      label: "Tech",
      alt: "Illustration editoriale Tech, circuit electronique",
      className: "from-neutral-100 via-sky-50 to-violet-100",
      accent: "bg-violet-700",
      background: "#f8fafc",
      foreground: "#6d28d9",
      detail: "#93c5fd",
      shapes: `<rect x="455" y="255" width="290" height="210" rx="24" fill="#e0e7ff" stroke="#6d28d9" stroke-width="12"/><path d="M455 295H340v-68M455 425H340v68M745 295h115v-68M745 425h115v68M525 255v-80M675 255v-80M525 465v80M675 465v80" stroke="#38bdf8" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><circle cx="340" cy="227" r="24" fill="#6d28d9"/><circle cx="340" cy="493" r="24" fill="#6d28d9"/><circle cx="860" cy="227" r="24" fill="#6d28d9"/><circle cx="860" cy="493" r="24" fill="#6d28d9"/>`,
    },
    {
      id: "tech-interface",
      category: "tech",
      variant: "interface",
      label: "Tech",
      alt: "Illustration editoriale Tech, interface numerique sans texte",
      className: "from-neutral-100 via-sky-50 to-violet-100",
      accent: "bg-violet-700",
      background: "#eff6ff",
      foreground: "#6d28d9",
      detail: "#93c5fd",
      shapes: `<rect x="230" y="165" width="740" height="435" rx="34" fill="#fff" fill-opacity=".86" stroke="#6d28d9" stroke-width="12"/><rect x="290" y="235" width="220" height="140" rx="20" fill="#dbeafe"/><rect x="550" y="235" width="360" height="52" rx="16" fill="#e0e7ff"/><rect x="550" y="325" width="280" height="52" rx="16" fill="#dbeafe"/><rect x="290" y="420" width="620" height="90" rx="20" fill="#f5f3ff"/><circle cx="340" cy="470" r="18" fill="#38bdf8"/><circle cx="405" cy="470" r="18" fill="#6d28d9"/>`,
    },
  ],
  sport: [
    {
      id: "sport-stadium",
      category: "sport",
      variant: "stadium",
      label: "Sport",
      alt: "Illustration editoriale Sport, stade",
      className: "from-lime-50 via-white to-emerald-100",
      accent: "bg-emerald-800",
      background: "#f7fee7",
      foreground: "#166534",
      detail: "#86efac",
      shapes: `<rect x="170" y="180" width="860" height="360" rx="32" fill="#dcfce7" stroke="#166534" stroke-width="12"/><rect x="230" y="240" width="740" height="240" rx="22" fill="#bbf7d0"/><circle cx="600" cy="360" r="86" fill="none" stroke="#166534" stroke-width="12"/><path d="M600 180v360M170 360h860M230 240h180v240H230zM790 240h180v240H790z" stroke="#166534" stroke-width="12" fill="none"/>`,
    },
    {
      id: "sport-motion",
      category: "sport",
      variant: "motion",
      label: "Sport",
      alt: "Illustration editoriale Sport, mouvement sportif",
      className: "from-lime-50 via-white to-emerald-100",
      accent: "bg-emerald-800",
      background: "#f0fdf4",
      foreground: "#166534",
      detail: "#86efac",
      shapes: `<path d="M250 475c115-130 230-185 345-165 85 15 155 72 230 45 55-20 90-70 125-125" stroke="#166534" stroke-width="22" stroke-linecap="round" fill="none"/><circle cx="530" cy="245" r="54" fill="#bbf7d0" stroke="#166534" stroke-width="10"/><path d="M480 335 385 470M565 325l80 175M595 345l145 60" stroke="#166534" stroke-width="18" stroke-linecap="round"/><path d="M220 535h760" stroke="#86efac" stroke-width="18" stroke-linecap="round"/>`,
    },
    {
      id: "sport-competition",
      category: "sport",
      variant: "competition",
      label: "Sport",
      alt: "Illustration editoriale Sport, competition",
      className: "from-lime-50 via-white to-emerald-100",
      accent: "bg-emerald-800",
      background: "#f7fee7",
      foreground: "#166534",
      detail: "#86efac",
      shapes: `<path d="M505 190h190v95c0 100-48 165-95 195-47-30-95-95-95-195v-95Z" fill="#dcfce7" stroke="#166534" stroke-width="12"/><path d="M505 240H360c5 85 45 145 130 160M695 240h145c-5 85-45 145-130 160" stroke="#166534" stroke-width="14" fill="none" stroke-linecap="round"/><rect x="555" y="480" width="90" height="70" rx="14" fill="#bbf7d0" stroke="#166534" stroke-width="10"/><rect x="450" y="550" width="300" height="36" rx="12" fill="#166534" opacity=".18"/>`,
    },
  ],
  politique: [
    {
      id: "politique-assembly",
      category: "politique",
      variant: "assembly",
      label: "Politique",
      alt: "Illustration editoriale Politique, assemblee",
      className: "from-stone-100 via-white to-red-100",
      accent: "bg-red-800",
      background: "#fef2f2",
      foreground: "#991b1b",
      detail: "#fecaca",
      shapes: `<path d="M260 260 600 150 940 260Z" fill="#fecaca" stroke="#991b1b" stroke-width="12" stroke-linejoin="round"/><rect x="300" y="260" width="70" height="250" rx="18" fill="#fff" stroke="#991b1b" stroke-width="10"/><rect x="435" y="260" width="70" height="250" rx="18" fill="#fff" stroke="#991b1b" stroke-width="10"/><rect x="570" y="260" width="70" height="250" rx="18" fill="#fff" stroke="#991b1b" stroke-width="10"/><rect x="705" y="260" width="70" height="250" rx="18" fill="#fff" stroke="#991b1b" stroke-width="10"/><rect x="840" y="260" width="70" height="250" rx="18" fill="#fff" stroke="#991b1b" stroke-width="10"/>`,
    },
    {
      id: "politique-podium",
      category: "politique",
      variant: "podium",
      label: "Politique",
      alt: "Illustration editoriale Politique, pupitre et micros",
      className: "from-stone-100 via-white to-red-100",
      accent: "bg-red-800",
      background: "#fff7ed",
      foreground: "#991b1b",
      detail: "#fecaca",
      shapes: `<rect x="425" y="340" width="350" height="210" rx="22" fill="#fff" stroke="#991b1b" stroke-width="12"/><path d="M500 340l-55-95M700 340l55-95" stroke="#991b1b" stroke-width="12" stroke-linecap="round"/><circle cx="438" cy="235" r="18" fill="#991b1b"/><circle cx="762" cy="235" r="18" fill="#991b1b"/><path d="M500 420h200M540 475h120" stroke="#fecaca" stroke-width="18" stroke-linecap="round"/><rect x="365" y="550" width="470" height="34" rx="12" fill="#991b1b" opacity=".16"/>`,
    },
    {
      id: "politique-documents",
      category: "politique",
      variant: "documents",
      label: "Politique",
      alt: "Illustration editoriale Politique, documents publics",
      className: "from-stone-100 via-white to-red-100",
      accent: "bg-red-800",
      background: "#fef2f2",
      foreground: "#991b1b",
      detail: "#fecaca",
      shapes: `<rect x="360" y="170" width="340" height="430" rx="24" fill="#fff" stroke="#991b1b" stroke-width="12"/><rect x="500" y="130" width="340" height="430" rx="24" fill="#fee2e2" stroke="#991b1b" stroke-width="12"/><path d="M555 240h205M555 305h205M555 370h150M555 455h105" stroke="#991b1b" stroke-width="14" stroke-linecap="round" opacity=".45"/><circle cx="720" cy="485" r="48" fill="#fecaca" stroke="#991b1b" stroke-width="10"/>`,
    },
  ],
  science: [
    {
      id: "science-laboratory",
      category: "science",
      variant: "laboratory",
      label: "Science",
      alt: "Illustration editoriale Science, laboratoire",
      className: "from-indigo-50 via-white to-cyan-100",
      accent: "bg-indigo-800",
      background: "#eef2ff",
      foreground: "#3730a3",
      detail: "#67e8f9",
      shapes: `<path d="M500 170h200v70l-55 85v170c0 70-90 70-90 0V325l-55-85v-70Z" fill="#fff" stroke="#3730a3" stroke-width="12" stroke-linejoin="round"/><path d="M555 405h90" stroke="#67e8f9" stroke-width="18" stroke-linecap="round"/><rect x="310" y="505" width="580" height="50" rx="18" fill="#c7d2fe"/><circle cx="365" cy="285" r="38" fill="#67e8f9" opacity=".55"/><circle cx="820" cy="245" r="28" fill="#3730a3" opacity=".2"/>`,
    },
    {
      id: "science-space",
      category: "science",
      variant: "space",
      label: "Science",
      alt: "Illustration editoriale Science, espace",
      className: "from-indigo-50 via-white to-cyan-100",
      accent: "bg-indigo-800",
      background: "#eef2ff",
      foreground: "#3730a3",
      detail: "#67e8f9",
      shapes: `<circle cx="570" cy="360" r="118" fill="#c4b5fd"/><ellipse cx="570" cy="360" rx="230" ry="88" fill="none" stroke="#3730a3" stroke-width="14"/><ellipse cx="570" cy="360" rx="166" ry="58" fill="none" stroke="#67e8f9" stroke-width="10"/><circle cx="795" cy="360" r="28" fill="#3730a3"/><circle cx="360" cy="240" r="18" fill="#67e8f9"/><circle cx="862" cy="226" r="10" fill="#3730a3"/>`,
    },
    {
      id: "science-data",
      category: "science",
      variant: "science-data",
      label: "Science",
      alt: "Illustration editoriale Science, donnees de recherche",
      className: "from-indigo-50 via-white to-cyan-100",
      accent: "bg-indigo-800",
      background: "#ecfeff",
      foreground: "#3730a3",
      detail: "#67e8f9",
      shapes: `<rect x="260" y="190" width="680" height="365" rx="30" fill="#fff" fill-opacity=".84" stroke="#3730a3" stroke-width="12"/><path d="M335 470c60-160 130-80 190-150s145-80 225 50 110 25 135-55" stroke="#0891b2" stroke-width="16" stroke-linecap="round" fill="none"/><path d="M335 270h530M335 360h530M335 450h530M420 235v250M600 235v250M780 235v250" stroke="#c7d2fe" stroke-width="8"/><circle cx="525" cy="320" r="20" fill="#3730a3"/><circle cx="750" cy="370" r="20" fill="#67e8f9"/>`,
    },
  ],
  culture: [
    {
      id: "culture-stage",
      category: "culture",
      variant: "stage",
      label: "Culture",
      alt: "Illustration editoriale Culture, scene",
      className: "from-rose-50 via-white to-amber-100",
      accent: "bg-amber-700",
      background: "#fff7ed",
      foreground: "#b45309",
      detail: "#fda4af",
      shapes: `<path d="M180 180h170v360H180c35-58 35-302 0-360ZM1020 180H850v360h170c-35-58-35-302 0-360Z" fill="#fecdd3"/><path d="M370 545h460M430 500c35-85 105-130 170-130s135 45 170 130" stroke="#b45309" stroke-width="14" stroke-linecap="round" fill="none"/><circle cx="600" cy="240" r="62" fill="#fed7aa" stroke="#b45309" stroke-width="10"/>`,
    },
    {
      id: "culture-cinema",
      category: "culture",
      variant: "cinema",
      label: "Culture",
      alt: "Illustration editoriale Culture, cinema",
      className: "from-rose-50 via-white to-amber-100",
      accent: "bg-amber-700",
      background: "#fff7ed",
      foreground: "#b45309",
      detail: "#fda4af",
      shapes: `<rect x="310" y="230" width="580" height="330" rx="30" fill="#fff" stroke="#b45309" stroke-width="12"/><path d="M310 320h580" stroke="#b45309" stroke-width="12"/><circle cx="390" cy="275" r="28" fill="#fed7aa"/><circle cx="495" cy="275" r="28" fill="#fecdd3"/><circle cx="600" cy="275" r="28" fill="#fed7aa"/><path d="M525 390v120l115-60-115-60Z" fill="#f59e0b" opacity=".38" stroke="#b45309" stroke-width="10" stroke-linejoin="round"/>`,
    },
    {
      id: "culture-book",
      category: "culture",
      variant: "book",
      label: "Culture",
      alt: "Illustration editoriale Culture, livre",
      className: "from-rose-50 via-white to-amber-100",
      accent: "bg-amber-700",
      background: "#fff7ed",
      foreground: "#b45309",
      detail: "#fda4af",
      shapes: `<path d="M255 210h285c55 0 80 35 80 80v285H335c-48 0-80-32-80-80V210Z" fill="#fff" stroke="#b45309" stroke-width="12"/><path d="M945 210H660c-55 0-80 35-80 80v285h285c48 0 80-32 80-80V210Z" fill="#ffedd5" stroke="#b45309" stroke-width="12"/><path d="M580 280v295M340 315h160M340 380h130M700 315h160M700 380h130" stroke="#b45309" stroke-width="12" stroke-linecap="round" opacity=".45"/>`,
    },
  ],
};

export const imageFallbacks: Record<CategorySlug, ArticleFallbackImage[]> = {
  france: createFallbackImages(fallbackConfigs.france),
  international: createFallbackImages(fallbackConfigs.international),
  tech: createFallbackImages(fallbackConfigs.tech),
  sport: createFallbackImages(fallbackConfigs.sport),
  politique: createFallbackImages(fallbackConfigs.politique),
  science: createFallbackImages(fallbackConfigs.science),
  culture: createFallbackImages(fallbackConfigs.culture),
};

export function getFallbacksForCategory(category: CategorySlug) {
  return imageFallbacks[category] ?? imageFallbacks.france;
}

export function createFallbackSvg(config: Pick<FallbackConfig, "background" | "foreground" | "detail" | "shapes">, variant = 0) {
  const decorations = [
    `<circle cx="1040" cy="120" r="92" fill="${config.detail}" fill-opacity=".32"/><circle cx="220" cy="610" r="124" fill="${config.foreground}" fill-opacity=".08"/>`,
    `<circle cx="150" cy="150" r="104" fill="${config.detail}" fill-opacity=".28"/><circle cx="1010" cy="600" r="150" fill="${config.foreground}" fill-opacity=".09"/>`,
    `<circle cx="600" cy="90" r="80" fill="${config.detail}" fill-opacity=".26"/><circle cx="1080" cy="640" r="120" fill="${config.foreground}" fill-opacity=".07"/><circle cx="140" cy="360" r="70" fill="${config.detail}" fill-opacity=".18"/>`,
  ];
  const gradients = [
    `x1="0%" y1="0%" x2="100%" y2="100%"`,
    `x1="100%" y1="0%" x2="0%" y2="100%"`,
    `x1="0%" y1="100%" x2="100%" y2="0%"`,
  ];
  const index = Math.abs(variant) % decorations.length;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="bg" ${gradients[index]}>
          <stop offset="0%" stop-color="${config.background}"/>
          <stop offset="100%" stop-color="#ffffff"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="720" fill="url(#bg)"/>
      ${decorations[index]}
      ${config.shapes}
    </svg>
  `.replace(/\s{2,}/g, " ").trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function createFallbackImages(configs: FallbackConfig[]): ArticleFallbackImage[] {
  return configs.map(({ background, foreground, detail, shapes, ...config }, index) => ({
    ...config,
    imageUrl: createFallbackSvg({ background, foreground, detail, shapes }, index),
  }));
}
