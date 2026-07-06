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
  france: { bg1: "#1e3a5f", bg2: "#2d5a8e", ink: "#f8fafc", mid: "#94a3b8", soft: "#1e293b", accent: "#dc2626" },
  international: { bg1: "#1a365d", bg2: "#2c5282", ink: "#f0f4f8", mid: "#a0aec0", soft: "#2d3748", accent: "#2563eb" },
  tech: { bg1: "#0f172a", bg2: "#1e293b", ink: "#e2e8f0", mid: "#64748b", soft: "#0f172a", accent: "#06b6d4" },
  sport: { bg1: "#1e293b", bg2: "#334155", ink: "#f1f5f9", mid: "#94a3b8", soft: "#1e293b", accent: "#eab308" },
  politique: { bg1: "#1e1b4b", bg2: "#312e81", ink: "#e0e7ff", mid: "#a5b4fc", soft: "#1e1b4b", accent: "#f59e0b" },
  science: { bg1: "#0f172a", bg2: "#1e3a5f", ink: "#e2e8f0", mid: "#64748b", soft: "#0f172a", accent: "#10b981" },
  culture: { bg1: "#1a1a2e", bg2: "#2d1b69", ink: "#e2e8f0", mid: "#a78bfa", soft: "#1a1a2e", accent: "#ec4899" },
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

/* ------------------------------- Scenes ----------------------------------- */

function gridLines(p: Palette) {
  let s = "";
  for (let i = 0; i < 12; i++) s += `<line x1="${i * 100}" y1="0" x2="${i * 100}" y2="720" stroke="${p.ink}" stroke-opacity="0.04" stroke-width="1"/>`;
  for (let i = 0; i < 8; i++) s += `<line x1="0" y1="${i * 90}" x2="1200" y2="${i * 90}" stroke="${p.ink}" stroke-opacity="0.04" stroke-width="1"/>`;
  return s;
}

const variants: Record<CategorySlug, VariantDef[]> = {
  france: [
    {
      id: "france-institution", variant: "institution",
      alt: "Illustration éditoriale : institution française",
      themes: ["politics", "justice"],
      scene: (p) => `
        <g>${gridLines(p)}
          <rect x="200" y="280" width="800" height="350" rx="8" fill="${p.mid}" fill-opacity="0.15"/>
          ${Array.from({ length: 6 }, (_, i) => `<rect x="${260 + i * 120}" y="320" width="80" height="270" rx="4" fill="${p.ink}" fill-opacity="0.1"/>`).join("")}
          <polygon points="200,280 600,180 1000,280" fill="${p.accent}" fill-opacity="0.2"/>
          <rect x="540" y="380" width="120" height="80" rx="4" fill="${p.ink}" fill-opacity="0.15"/>
          <rect x="560" y="390" width="80" height="10" rx="2" fill="${p.ink}" fill-opacity="0.25"/>
          <rect x="560" y="410" width="60" height="8" rx="2" fill="${p.ink}" fill-opacity="0.15"/>
        </g>`,
    },
    {
      id: "france-city", variant: "city",
      alt: "Illustration éditoriale : ville française",
      themes: ["society", "economy"],
      scene: (p) => {
        const heights = [180, 220, 150, 260, 200, 240, 170, 210, 190, 230];
        return `<g>${gridLines(p)}
          ${heights.map((h, i) => `<rect x="${80 + i * 110}" y="${520 - h}" width="${50 + (i % 3) * 15}" height="${h}" rx="3" fill="${p.ink}" fill-opacity="${0.08 + (i % 5) * 0.02}"/>`).join("")}
          ${Array.from({ length: 20 }, (_, i) => {
            const bx = 90 + Math.floor(i / 4) * 110 + (i % 4) * 20;
            const by = 490 - heights[Math.floor(i / 4)] + 30 + (i % 4) * 25;
            return by > 150 ? `<rect x="${bx}" y="${by}" width="12" height="8" rx="2" fill="${p.accent}" fill-opacity="0.2"/>` : "";
          }).join("")}
        </g>`;
      },
    },
    {
      id: "france-society", variant: "society",
      alt: "Illustration éditoriale : société et services publics",
      themes: ["society", "education", "health"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 10 }, (_, i) => `<circle cx="${200 + i * 90}" cy="480" r="${15 + Math.sin(i) * 5}" fill="${p.ink}" fill-opacity="${0.08 + i * 0.01}"/>`).join("")}
        <rect x="300" y="280" width="600" height="200" rx="8" fill="${p.ink}" fill-opacity="0.06"/>
        <rect x="350" y="310" width="500" height="140" rx="6" fill="${p.ink}" fill-opacity="0.04"/>
      </g>`,
    },
    {
      id: "france-justice", variant: "justice",
      alt: "Illustration éditoriale : justice française",
      themes: ["justice"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="500" y="240" width="200" height="380" rx="6" fill="${p.ink}" fill-opacity="0.12"/>
        <polygon points="540,240 660,240 600,190" fill="${p.accent}" fill-opacity="0.25"/>
        <rect x="280" y="360" width="640" height="4" rx="2" fill="${p.ink}" fill-opacity="0.15"/>
        ${Array.from({ length: 3 }, (_, i) => `<rect x="${330 + i * 200}" y="380" width="160" height="180" rx="4" fill="${p.ink}" fill-opacity="0.06"/>`).join("")}
      </g>`,
    },
    {
      id: "france-newsroom", variant: "newsroom",
      alt: "Illustration éditoriale : rédaction / média",
      themes: ["media"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 6 }, (_, i) => `<rect x="${140 + i * 170}" y="${240 + i * 15}" width="150" height="${420 - i * 25}" rx="4" fill="${p.ink}" fill-opacity="${0.06 + i * 0.01}"/><rect x="${155 + i * 170}" y="${270 + i * 15}" width="120" height="80" rx="3" fill="${p.ink}" fill-opacity="0.04"/><rect x="${155 + i * 170}" y="${365 + i * 15}" width="120" height="8" rx="2" fill="${p.accent}" fill-opacity="0.15"/>`).join("")}
      </g>`,
    },
  ],
  international: [
    {
      id: "international-summit", variant: "summit",
      alt: "Illustration éditoriale : sommet international",
      themes: ["diplomacy"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="150" y="300" width="900" height="350" rx="12" fill="${p.ink}" fill-opacity="0.1"/>
        ${Array.from({ length: 10 }, (_, i) => `<rect x="${200 + i * 85}" y="420" width="60" height="100" rx="4" fill="${p.ink}" fill-opacity="${0.06 + (i % 4) * 0.02}"/>`).join("")}
        <rect x="180" y="330" width="3" height="45" fill="${p.ink}" fill-opacity="0.3"/>
        <rect x="178" y="330" width="28" height="18" rx="2" fill="#2563eb" fill-opacity="0.25"/>
        <rect x="400" y="360" width="400" height="40" rx="6" fill="${p.ink}" fill-opacity="0.08"/>
      </g>`,
    },
    {
      id: "international-worldmap", variant: "worldmap",
      alt: "Illustration éditoriale : carte du monde et liaisons",
      themes: ["geopolitics"],
      scene: (p) => {
        const shapes = [[300,250,180,140],[350,220,120,160],[420,380,90,110],[580,240,220,170],[750,280,130,140],[530,440,280,140],[660,190,70,70],[830,330,100,190],[180,380,100,80]];
        return `<g>${gridLines(p)}
          ${shapes.map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${p.ink}" fill-opacity="0.06"/>`).join("")}
          ${Array.from({ length: 50 }, (_, i) => `<circle cx="${50 + ((i * 127) % 1100)}" cy="${50 + ((i * 89) % 620)}" r="${1 + (i % 2)}" fill="${p.accent}" fill-opacity="${0.1 + (i % 5) * 0.05}"/>`).join("")}
        </g>`;
      },
    },
    {
      id: "international-defense", variant: "defense",
      alt: "Illustration éditoriale : défense et sécurité",
      themes: ["defense"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 8 }, (_, i) => `<rect x="${160 + i * 120}" y="460" width="80" height="200" rx="3" fill="${p.ink}" fill-opacity="${0.06 + i * 0.01}"/>`).join("")}
        <ellipse cx="600" cy="400" rx="220" ry="90" fill="${p.accent}" fill-opacity="0.06"/>
        <circle cx="600" cy="380" r="50" fill="none" stroke="${p.ink}" stroke-width="2" stroke-opacity="0.15"/>
        <circle cx="600" cy="380" r="35" fill="none" stroke="${p.ink}" stroke-width="1.5" stroke-opacity="0.1"/>
        ${Array.from({ length: 12 }, (_, i) => {
          const a = (i * 30 * Math.PI) / 180;
          return `<line x1="${600 + 35 * Math.cos(a)}" y1="${380 + 35 * Math.sin(a)}" x2="${600 + 50 * Math.cos(a)}" y2="${380 + 50 * Math.sin(a)}" stroke="${p.ink}" stroke-width="1" stroke-opacity="0.15"/>`;
        }).join("")}
      </g>`,
    },
    {
      id: "international-diplomacy", variant: "diplomacy",
      alt: "Illustration éditoriale : diplomatie",
      themes: ["diplomacy", "economy"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="200" y="320" width="800" height="320" rx="16" fill="${p.ink}" fill-opacity="0.06"/>
        <rect x="350" y="350" width="500" height="50" rx="8" fill="${p.ink}" fill-opacity="0.1"/>
        ${Array.from({ length: 14 }, (_, i) => `<rect x="${260 + i * 50}" y="430" width="30" height="80" rx="2" fill="${p.ink}" fill-opacity="0.08"/>`).join("")}
      </g>`,
    },
    {
      id: "international-crisis", variant: "crisis",
      alt: "Illustration éditoriale : actualité internationale",
      themes: ["geopolitics", "media"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 5 }, (_, i) => `<rect x="${200 + i * 200}" y="${250}" width="160" height="${350 - i * 40}" rx="6" fill="${p.ink}" fill-opacity="${0.12 - i * 0.015}"/>`).join("")}
        <rect x="100" y="520" width="1000" height="3" fill="${p.accent}" fill-opacity="0.25"/>
      </g>`,
    },
  ],
  tech: [
    {
      id: "tech-datacenter", variant: "datacenter",
      alt: "Illustration éditoriale : centre de données",
      themes: ["software"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 4 }, (_, i) => Array.from({ length: 6 }, (_, j) => {
          const rackX = 200 + i * 220;
          const rackY = 290 + j * 55;
          const leds = Array.from({ length: 6 }, (_, k) =>
            `<circle cx="${220 + k * 28}" cy="${307 + j * 55}" r="5" fill="${k % 2 === 0 ? p.accent : p.ink}" fill-opacity="${k % 2 === 0 ? 0.3 : 0.06}"/>`
          ).join("");
          return `<rect x="${rackX}" y="${rackY}" width="180" height="35" rx="3" fill="${p.ink}" fill-opacity="${0.05 + j * 0.01}"/>${leds}`;
        }).join("")).join("")}
      </g>`,
    },
    {
      id: "tech-cybersecurity", variant: "cybersecurity",
      alt: "Illustration éditoriale : cybersécurité",
      themes: ["cybersecurity"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="300" y="200" width="600" height="400" rx="12" fill="${p.ink}" fill-opacity="0.06"/>
        <rect x="300" y="200" width="600" height="35" rx="8" fill="${p.accent}" fill-opacity="0.15"/>
        ${Array.from({ length: 3 }, (_, i) => Array.from({ length: 4 }, (_, j) =>
          `<rect x="${360 + j * 130}" y="${270 + i * 100}" width="90" height="60" rx="4" fill="${p.ink}" fill-opacity="0.05"/>`
        ).join("")).join("")}
      </g>`,
    },
    {
      id: "tech-ai", variant: "ai",
      alt: "Illustration éditoriale : intelligence artificielle",
      themes: ["ai"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 8 }, (_, i) => Array.from({ length: 6 }, (_, j) =>
          `<circle cx="${200 + i * 110}" cy="${220 + j * 70}" r="${4 + Math.sin(i * j) * 3}" fill="${(i + j) % 2 === 0 ? p.accent : p.ink}" fill-opacity="${0.08 + Math.sin(i * j) * 0.04}"/>`
        ).join("")).join("")}
        ${Array.from({ length: 30 }, (_, i) => {
          const x1 = 200 + ((i * 73) % 800), y1 = 220 + ((i * 47) % 350);
          const x2 = 200 + ((i * 91) % 800), y2 = 220 + ((i * 59) % 350);
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.06"/>`;
        }).join("")}
      </g>`,
    },
    {
      id: "tech-interface", variant: "interface",
      alt: "Illustration éditoriale : interface numérique",
      themes: ["software"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="150" y="180" width="900" height="460" rx="12" fill="${p.ink}" fill-opacity="0.05"/>
        <rect x="180" y="210" width="200" height="45" rx="6" fill="${p.ink}" fill-opacity="0.08"/>
        <rect x="420" y="210" width="580" height="45" rx="6" fill="${p.ink}" fill-opacity="0.05"/>
        ${Array.from({ length: 4 }, (_, i) => `<rect x="${180 + i * 230}" y="290" width="190" height="140" rx="8" fill="${p.ink}" fill-opacity="0.05"/>`).join("")}
      </g>`,
    },
    {
      id: "tech-chip", variant: "chip",
      alt: "Illustration éditoriale : puce et matériel",
      themes: ["software"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="400" y="200" width="400" height="400" rx="16" fill="${p.ink}" fill-opacity="0.06"/>
        <rect x="430" y="230" width="340" height="340" rx="8" fill="${p.ink}" fill-opacity="0.1"/>
        <rect x="550" y="360" width="100" height="80" rx="4" fill="${p.accent}" fill-opacity="0.12"/>
        ${Array.from({ length: 18 }, (_, i) => {
          const px = 450 + i * 18;
          return `<line x1="${px}" y1="210" x2="${px}" y2="230" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.15"/><line x1="${px}" y1="570" x2="${px}" y2="590" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.15"/>`;
        }).join("")}
        ${Array.from({ length: 18 }, (_, i) => {
          const py = 245 + i * 18;
          return `<line x1="410" y1="${py}" x2="430" y2="${py}" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.15"/><line x1="770" y1="${py}" x2="790" y2="${py}" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.15"/>`;
        }).join("")}
      </g>`,
    },
  ],
  sport: [
    {
      id: "sport-stadium", variant: "stadium",
      alt: "Illustration éditoriale : stade",
      themes: ["football"],
      scene: (p) => `<g>${gridLines(p)}
        <ellipse cx="600" cy="400" rx="420" ry="260" fill="${p.ink}" fill-opacity="0.06"/>
        <ellipse cx="600" cy="400" rx="360" ry="200" fill="none" stroke="${p.ink}" stroke-width="2" stroke-opacity="0.08"/>
        <ellipse cx="600" cy="400" rx="300" ry="150" fill="none" stroke="${p.ink}" stroke-width="1" stroke-opacity="0.06"/>
        <ellipse cx="600" cy="400" rx="200" ry="100" fill="${p.accent}" fill-opacity="0.06"/>
        ${Array.from({ length: 24 }, (_, i) => {
          const a = (i * 15 * Math.PI) / 180;
          return `<line x1="${600 + 360 * Math.cos(a)}" y1="${400 + 360 * Math.sin(a)}" x2="${600 + 420 * Math.cos(a)}" y2="${400 + 420 * Math.sin(a)}" stroke="${p.accent}" stroke-width="2" stroke-opacity="0.08"/>`;
        }).join("")}
      </g>`,
    },
    {
      id: "sport-competition", variant: "competition",
      alt: "Illustration éditoriale : compétition et trophée",
      themes: ["football", "athletics"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 10 }, (_, i) => `<rect x="${150 + i * 100}" y="${350 + Math.sin(i) * 20}" width="60" height="${150 + Math.cos(i) * 30}" rx="4" fill="${p.ink}" fill-opacity="${0.06 + (i % 3) * 0.02}"/>`).join("")}
        <rect x="100" y="480" width="1000" height="4" rx="2" fill="${p.accent}" fill-opacity="0.2"/>
      </g>`,
    },
    {
      id: "sport-motion", variant: "motion",
      alt: "Illustration éditoriale : mouvement sportif",
      themes: ["athletics"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 25 }, (_, i) => `<circle cx="${80 + i * 44}" cy="${380 + Math.sin(i * 0.6) * 90}" r="${7 + Math.sin(i) * 3}" fill="${p.ink}" fill-opacity="${0.08 + Math.sin(i * 0.5) * 0.04}"/>`).join("")}
      </g>`,
    },
    {
      id: "sport-arena", variant: "arena",
      alt: "Illustration éditoriale : salle et tribunes",
      themes: ["athletics"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="100" y="300" width="1000" height="350" rx="8" fill="${p.ink}" fill-opacity="0.05"/>
        <ellipse cx="600" cy="450" rx="320" ry="130" fill="${p.ink}" fill-opacity="0.06"/>
        ${Array.from({ length: 30 }, (_, i) => {
          const a = (i * 12 * Math.PI) / 180;
          return `<circle cx="${600 + 280 * Math.cos(a)}" cy="${450 + 100 * Math.sin(a)}" r="5" fill="${p.accent}" fill-opacity="0.06"/>`;
        }).join("")}
      </g>`,
    },
    {
      id: "sport-podium", variant: "podium",
      alt: "Illustration éditoriale : podium et médaille",
      themes: ["athletics", "football"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 3 }, (_, i) => `<rect x="${250 + i * 300}" y="${500 - i * 60}" width="200" height="${220 + i * 60}" rx="4" fill="${p.ink}" fill-opacity="${0.06 + i * 0.025}"/>`).join("")}
        ${Array.from({ length: 3 }, (_, i) => `<rect x="${300 + i * 300}" y="${440 - i * 60}" width="100" height="30" rx="4" fill="${p.accent}" fill-opacity="0.2"/>`).join("")}
      </g>`,
    },
  ],
  politique: [
    {
      id: "politique-assembly", variant: "assembly",
      alt: "Illustration éditoriale : hémicycle",
      themes: ["politics", "politics-parliament"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 24 }, (_, i) => {
          const a = ((i * 15 - 180) * Math.PI) / 180;
          const r = 200 + i * 4;
          return `<rect x="${600 + r * Math.cos(a) - 14}" y="${400 + r * Math.sin(a) - 18}" width="28" height="36" rx="3" fill="${p.ink}" fill-opacity="${0.06 + (i % 6) * 0.01}"/>`;
        }).join("")}
        <rect x="300" y="180" width="600" height="35" rx="6" fill="${p.accent}" fill-opacity="0.15"/>
        <rect x="350" y="190" width="500" height="8" rx="2" fill="${p.ink}" fill-opacity="0.12"/>
      </g>`,
    },
    {
      id: "politique-podium", variant: "podium",
      alt: "Illustration éditoriale : pupitre et micros",
      themes: ["politics", "social-dialogue", "politics-reform"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="200" y="360" width="800" height="45" rx="22" fill="${p.ink}" fill-opacity="0.12"/>
        ${Array.from({ length: 12 }, (_, i) => `<circle cx="${250 + i * 65}" cy="382" r="${8 + Math.sin(i) * 2}" fill="${p.ink}" fill-opacity="0.08"/>`).join("")}
        <rect x="400" y="280" width="400" height="35" rx="6" fill="${p.accent}" fill-opacity="0.12"/>
      </g>`,
    },
    {
      id: "politique-documents", variant: "documents",
      alt: "Illustration éditoriale : documents et loi",
      themes: ["politics-budget", "economy", "justice", "politics-reform"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 5 }, (_, i) => {
          const x = 250 + i * 170, y = 300 + i * 10;
          return `<rect x="${x}" y="${y}" width="220" height="280" rx="4" fill="${p.ink}" fill-opacity="${0.05 + i * 0.015}" transform="rotate(${-4 + i * 2}, ${x + 110}, ${y + 140})"/>`;
        }).join("")}
      </g>`,
    },
    {
      id: "politique-concertation", variant: "concertation",
      alt: "Illustration éditoriale : table de concertation et négociation sociale",
      themes: ["social-dialogue", "politics-reform", "society"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="480" y="200" width="240" height="45" rx="6" fill="${p.ink}" fill-opacity="0.08"/>
        ${Array.from({ length: 6 }, (_, i) => {
          const bx = 200 + i * 150;
          return `<rect x="${bx}" y="320" width="100" height="80" rx="6" fill="${p.ink}" fill-opacity="0.06"/><rect x="${bx + 10}" y="330" width="80" height="10" rx="2" fill="${p.ink}" fill-opacity="0.1"/><rect x="${bx + 10}" y="350" width="60" height="8" rx="2" fill="${p.ink}" fill-opacity="0.06"/>`;
        }).join("")}
      </g>`,
    },
    {
      id: "politique-ballot", variant: "ballot",
      alt: "Illustration éditoriale : élection et vote",
      themes: ["politics-election", "politics"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 6 }, (_, i) => `<rect x="${200 + i * 150}" y="320" width="100" height="80" rx="6" fill="${p.ink}" fill-opacity="0.06"/><rect x="${210 + i * 150}" y="330" width="80" height="10" rx="2" fill="${p.ink}" fill-opacity="0.1"/><rect x="${210 + i * 150}" y="350" width="60" height="8" rx="2" fill="${p.ink}" fill-opacity="0.06"/>`).join("")}
      </g>`,
    },
  ],
  science: [
    {
      id: "science-laboratory", variant: "laboratory",
      alt: "Illustration éditoriale : laboratoire",
      themes: ["research", "health"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 6 }, (_, i) => `<rect x="${160 + i * 160}" y="360" width="100" height="${140 + Math.sin(i) * 20}" rx="6" fill="${p.ink}" fill-opacity="0.05"/><circle cx="${210 + i * 160}" cy="350" r="14" fill="${p.accent}" fill-opacity="0.08"/>`).join("")}
      </g>`,
    },
    {
      id: "science-space", variant: "space",
      alt: "Illustration éditoriale : espace",
      themes: ["space"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 60 }, (_, i) => `<circle cx="${((i * 137) % 1100) + 50}" cy="${((i * 71) % 620) + 50}" r="${0.5 + (i % 3)}" fill="${p.ink}" fill-opacity="${0.1 + (i % 5) * 0.06}"/>`).join("")}
        <ellipse cx="600" cy="360" rx="120" ry="80" fill="${p.ink}" fill-opacity="0.08"/>
        <ellipse cx="600" cy="360" rx="90" ry="55" fill="${p.accent}" fill-opacity="0.06"/>
        ${Array.from({ length: 8 }, (_, i) => {
          const a = (i * 45 * Math.PI) / 180;
          return `<ellipse cx="${600 + 180 * Math.cos(a)}" cy="${360 + 180 * Math.sin(a)}" rx="12" ry="6" fill="${p.ink}" fill-opacity="0.05"/>`;
        }).join("")}
      </g>`,
    },
    {
      id: "science-microscope", variant: "microscope",
      alt: "Illustration éditoriale : recherche au microscope",
      themes: ["research", "health"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="500" y="250" width="200" height="350" rx="8" fill="${p.ink}" fill-opacity="0.06"/>
        <circle cx="600" cy="300" r="35" fill="${p.accent}" fill-opacity="0.08"/>
        <rect x="520" y="350" width="160" height="6" rx="3" fill="${p.ink}" fill-opacity="0.1"/>
        ${Array.from({ length: 5 }, (_, i) => `<circle cx="${585 + i * 8}" cy="${295 + i * 4}" r="2.5" fill="${p.ink}" fill-opacity="0.12"/>`).join("")}
      </g>`,
    },
    {
      id: "science-data", variant: "data",
      alt: "Illustration éditoriale : données de recherche",
      themes: ["research"],
      scene: (p) => {
        const bars = [80, 140, 110, 200, 160, 240, 120, 180, 90, 150];
        return `<g>${gridLines(p)}
          ${bars.map((h, i) => `<rect x="${140 + i * 100}" y="${520 - h}" width="65" height="${h}" rx="4" fill="${i % 2 === 0 ? p.accent : p.ink}" fill-opacity="${0.1 + (i % 3) * 0.03}"/>`).join("")}
          <rect x="80" y="540" width="1040" height="3" rx="1" fill="${p.ink}" fill-opacity="0.15"/>
        </g>`;
      },
    },
    {
      id: "science-climate", variant: "climate",
      alt: "Illustration éditoriale : climat et météo",
      themes: ["climate", "weather"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 25 }, (_, i) => `<rect x="${100 + i * 42}" y="${280 + Math.sin(i * 0.7) * 60}" width="20" height="${200 + Math.sin(i * 0.3) * 40}" rx="3" fill="${p.ink}" fill-opacity="${0.05 + (i % 5) * 0.01}"/>`).join("")}
        <path d="M100,460 Q400,300 600,420 Q800,540 1100,380" fill="none" stroke="${p.accent}" stroke-width="3" stroke-opacity="0.25"/>
      </g>`,
    },
  ],
  culture: [
    {
      id: "culture-stage", variant: "stage",
      alt: "Illustration éditoriale : scène et spectacle",
      themes: ["music", "art"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="100" y="460" width="1000" height="25" rx="4" fill="${p.ink}" fill-opacity="0.1"/>
        ${Array.from({ length: 18 }, (_, i) => {
          const a = ((i * 20 - 180) * Math.PI) / 180;
          const r = 130 + i * 12;
          return `<rect x="${600 + r * Math.cos(a) - 8}" y="${400 + r * Math.sin(a) - 12}" width="16" height="24" rx="2" fill="${p.ink}" fill-opacity="${0.04 + (i % 6) * 0.01}"/>`;
        }).join("")}
        <rect x="400" y="400" width="400" height="45" rx="6" fill="${p.accent}" fill-opacity="0.12"/>
      </g>`,
    },
    {
      id: "culture-cinema", variant: "cinema",
      alt: "Illustration éditoriale : cinéma",
      themes: ["cinema"],
      scene: (p) => `<g>${gridLines(p)}
        <rect x="150" y="180" width="900" height="460" rx="12" fill="${p.ink}" fill-opacity="0.05"/>
        <rect x="200" y="220" width="800" height="380" rx="8" fill="${p.ink}" fill-opacity="0.08"/>
        ${Array.from({ length: 10 }, (_, i) => `<rect x="${250 + i * 80}" y="${250 + i * 4}" width="45" height="${70 + i * 2}" rx="3" fill="${p.ink}" fill-opacity="${0.03 + i * 0.005}"/>`).join("")}
      </g>`,
    },
    {
      id: "culture-book", variant: "book",
      alt: "Illustration éditoriale : littérature",
      themes: ["literature"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 10 }, (_, i) => `<rect x="${220 + i * 85}" y="${270 + i * 8}" width="55" height="${330 - i * 10}" rx="3" fill="${p.ink}" fill-opacity="${0.05 + i * 0.01}"/><rect x="${228 + i * 85}" y="${290 + i * 8}" width="40" height="6" rx="2" fill="${p.accent}" fill-opacity="${0.1 + i * 0.02}"/>`).join("")}
      </g>`,
    },
    {
      id: "culture-music", variant: "music",
      alt: "Illustration éditoriale : musique",
      themes: ["music"],
      scene: (p) => `<g>${gridLines(p)}
        ${Array.from({ length: 10 }, (_, i) => `<rect x="${200 + i * 90}" y="${260 + Math.sin(i) * 50}" width="45" height="${200 + Math.cos(i) * 40}" rx="4" fill="${p.ink}" fill-opacity="${0.06 + (i % 3) * 0.02}"/>`).join("")}
        ${Array.from({ length: 5 }, (_, i) => `<circle cx="${222 + i * 90}" cy="${235 + Math.sin(i) * 50}" r="18" fill="${p.accent}" fill-opacity="0.12"/>`).join("")}
      </g>`,
    },
    {
      id: "culture-museum", variant: "museum",
      alt: "Illustration éditoriale : musée et exposition",
      themes: ["art"],
      scene: (p) => `<g>${gridLines(p)}
        <polygon points="200,250 600,180 1000,250 1000,550 200,550" fill="${p.ink}" fill-opacity="0.06"/>
        <polygon points="250,250 600,195 950,250" fill="${p.accent}" fill-opacity="0.08"/>
        <rect x="200" y="250" width="800" height="4" fill="${p.ink}" fill-opacity="0.1"/>
        ${Array.from({ length: 4 }, (_, i) => `<rect x="${300 + i * 160}" y="320" width="100" height="180" rx="4" fill="${p.ink}" fill-opacity="0.05"/>`).join("")}
      </g>`,
    },
  ],
};

/* ------------------------------- Assembly --------------------------------- */

function buildSvg(p: Palette, scene: string) {
  const glow = [
    `<radialGradient id="g" cx="30%" cy="24%" r="80%"><stop offset="0%" stop-color="#fff" stop-opacity="0.15"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="g" cx="72%" cy="20%" r="85%"><stop offset="0%" stop-color="#fff" stop-opacity="0.12"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="g" cx="50%" cy="10%" r="90%"><stop offset="0%" stop-color="#fff" stop-opacity="0.1"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
  ][0];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="s" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient>
      ${glow}
      <linearGradient id="sc" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="55%" stop-color="${p.ink}" stop-opacity="0"/><stop offset="100%" stop-color="${p.ink}" stop-opacity="0.35"/></linearGradient>
    </defs>
    <rect width="1200" height="720" fill="url(#s)"/>
    <rect width="1200" height="720" fill="url(#g)"/>
    ${scene}
    <rect width="1200" height="720" fill="url(#sc)"/>
  </svg>`.replace(/\s{2,}/g, " ").replace(/>\s+</g, "><").trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function build(): Record<CategorySlug, ArticleFallbackImage[]> {
  const entries = (Object.keys(variants) as CategorySlug[]).map((category) => {
    const palette = palettes[category];
    const { className, accent } = containerClass[category];
    const list = variants[category].map((def) => ({
      id: def.id,
      category,
      variant: def.variant,
      label: categoryLabels[category],
      alt: def.alt,
      className,
      accent,
      themes: def.themes,
      imageUrl: buildSvg(palette, def.scene(palette)),
    }));
    return [category, list] as const;
  });
  return Object.fromEntries(entries) as Record<CategorySlug, ArticleFallbackImage[]>;
}

export const imageFallbacks: Record<CategorySlug, ArticleFallbackImage[]> = build();

export function getFallbacksForCategory(category: CategorySlug) {
  return imageFallbacks[category] ?? imageFallbacks.france;
}
