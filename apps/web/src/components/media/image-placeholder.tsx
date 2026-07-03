import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/lib/types";

type ImagePlaceholderProps = {
  label?: string;
  className?: string;
  category?: CategorySlug;
  src?: string;
};

const fallbackStyles: Record<CategorySlug, { label: string; className: string; accent: string; illustration: string }> = {
  france: {
    label: "France",
    className: "from-slate-100 via-white to-blue-100",
    accent: "bg-blue-900",
    illustration: createFallbackIllustration({
      background: "#eff6ff",
      foreground: "#1d4ed8",
      detail: "#93c5fd",
      shapes: `
        <rect x="0" y="0" width="1200" height="720" fill="url(#bg)" />
        <rect x="120" y="390" width="120" height="190" rx="12" fill="#dbeafe" />
        <rect x="270" y="330" width="160" height="250" rx="14" fill="#bfdbfe" />
        <rect x="460" y="285" width="200" height="295" rx="16" fill="#93c5fd" />
        <rect x="700" y="360" width="150" height="220" rx="14" fill="#bfdbfe" />
        <rect x="890" y="250" width="180" height="330" rx="18" fill="#dbeafe" />
        <rect x="555" y="170" width="18" height="115" rx="9" fill="#1d4ed8" />
        <circle cx="564" cy="145" r="34" fill="#1d4ed8" />
      `,
    }),
  },
  international: {
    label: "International",
    className: "from-cyan-50 via-white to-emerald-100",
    accent: "bg-emerald-700",
    illustration: createFallbackIllustration({
      background: "#ecfeff",
      foreground: "#0f766e",
      detail: "#99f6e4",
      shapes: `
        <rect x="0" y="0" width="1200" height="720" fill="url(#bg)" />
        <circle cx="600" cy="360" r="205" fill="#ffffff" fill-opacity="0.74" />
        <circle cx="600" cy="360" r="205" stroke="#0f766e" stroke-width="16" fill="none" />
        <ellipse cx="600" cy="360" rx="205" ry="82" stroke="#0f766e" stroke-width="12" fill="none" opacity="0.7" />
        <ellipse cx="600" cy="360" rx="108" ry="205" stroke="#0f766e" stroke-width="12" fill="none" opacity="0.7" />
        <path d="M395 360h410M450 250c95 58 205 58 300 0M450 470c95-58 205-58 300 0" stroke="#14b8a6" stroke-width="12" stroke-linecap="round" />
        <circle cx="965" cy="178" r="58" fill="#99f6e4" />
      `,
    }),
  },
  tech: {
    label: "Tech",
    className: "from-neutral-100 via-sky-50 to-violet-100",
    accent: "bg-violet-700",
    illustration: createFallbackIllustration({
      background: "#f5f3ff",
      foreground: "#6d28d9",
      detail: "#93c5fd",
      shapes: `
        <rect x="0" y="0" width="1200" height="720" fill="url(#bg)" />
        <rect x="260" y="170" width="680" height="380" rx="34" fill="#ffffff" fill-opacity="0.82" stroke="#6d28d9" stroke-width="12" />
        <rect x="455" y="255" width="290" height="210" rx="24" fill="#e0e7ff" stroke="#6d28d9" stroke-width="10" />
        <path d="M455 295H340v-68M455 425H340v68M745 295h115v-68M745 425h115v68M525 255v-80M675 255v-80M525 465v80M675 465v80" stroke="#38bdf8" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="340" cy="227" r="24" fill="#6d28d9" />
        <circle cx="340" cy="493" r="24" fill="#6d28d9" />
        <circle cx="860" cy="227" r="24" fill="#6d28d9" />
        <circle cx="860" cy="493" r="24" fill="#6d28d9" />
      `,
    }),
  },
  sport: {
    label: "Sport",
    className: "from-lime-50 via-white to-emerald-100",
    accent: "bg-emerald-800",
    illustration: createFallbackIllustration({
      background: "#f7fee7",
      foreground: "#166534",
      detail: "#86efac",
      shapes: `
        <rect x="0" y="0" width="1200" height="720" fill="url(#bg)" />
        <rect x="170" y="180" width="860" height="360" rx="32" fill="#dcfce7" stroke="#166534" stroke-width="12" />
        <rect x="230" y="240" width="740" height="240" rx="22" fill="#bbf7d0" />
        <circle cx="600" cy="360" r="86" fill="none" stroke="#166534" stroke-width="12" />
        <path d="M600 180v360M170 360h860M230 240h180v240H230zM790 240h180v240H790z" stroke="#166534" stroke-width="12" fill="none" />
        <circle cx="920" cy="215" r="42" fill="#166534" fill-opacity="0.14" />
      `,
    }),
  },
  politique: {
    label: "Politique",
    className: "from-stone-100 via-white to-red-100",
    accent: "bg-red-800",
    illustration: createFallbackIllustration({
      background: "#fef2f2",
      foreground: "#991b1b",
      detail: "#fecaca",
      shapes: `
        <rect x="0" y="0" width="1200" height="720" fill="url(#bg)" />
        <path d="M260 260 600 150 940 260Z" fill="#fecaca" stroke="#991b1b" stroke-width="12" stroke-linejoin="round" />
        <rect x="300" y="260" width="70" height="250" rx="18" fill="#ffffff" stroke="#991b1b" stroke-width="10" />
        <rect x="435" y="260" width="70" height="250" rx="18" fill="#ffffff" stroke="#991b1b" stroke-width="10" />
        <rect x="570" y="260" width="70" height="250" rx="18" fill="#ffffff" stroke="#991b1b" stroke-width="10" />
        <rect x="705" y="260" width="70" height="250" rx="18" fill="#ffffff" stroke="#991b1b" stroke-width="10" />
        <rect x="840" y="260" width="70" height="250" rx="18" fill="#ffffff" stroke="#991b1b" stroke-width="10" />
        <rect x="250" y="510" width="700" height="38" rx="12" fill="#991b1b" fill-opacity="0.15" />
      `,
    }),
  },
  science: {
    label: "Science",
    className: "from-indigo-50 via-white to-cyan-100",
    accent: "bg-indigo-800",
    illustration: createFallbackIllustration({
      background: "#eef2ff",
      foreground: "#3730a3",
      detail: "#67e8f9",
      shapes: `
        <rect x="0" y="0" width="1200" height="720" fill="url(#bg)" />
        <circle cx="570" cy="360" r="118" fill="#c4b5fd" />
        <ellipse cx="570" cy="360" rx="230" ry="88" fill="none" stroke="#3730a3" stroke-width="14" />
        <ellipse cx="570" cy="360" rx="166" ry="58" fill="none" stroke="#67e8f9" stroke-width="10" />
        <circle cx="795" cy="360" r="28" fill="#3730a3" />
        <circle cx="360" cy="240" r="18" fill="#67e8f9" />
        <circle cx="862" cy="226" r="10" fill="#3730a3" />
        <circle cx="262" cy="470" r="10" fill="#3730a3" />
      `,
    }),
  },
  culture: {
    label: "Culture",
    className: "from-rose-50 via-white to-amber-100",
    accent: "bg-amber-700",
    illustration: createFallbackIllustration({
      background: "#fff7ed",
      foreground: "#b45309",
      detail: "#fda4af",
      shapes: `
        <rect x="0" y="0" width="1200" height="720" fill="url(#bg)" />
        <path d="M180 180h170v360H180c35-58 35-302 0-360ZM1020 180H850v360h170c-35-58-35-302 0-360Z" fill="#fecdd3" />
        <rect x="395" y="205" width="410" height="310" rx="28" fill="#ffffff" fill-opacity="0.86" stroke="#b45309" stroke-width="12" />
        <rect x="448" y="250" width="74" height="220" rx="14" fill="#fef3c7" />
        <rect x="554" y="250" width="74" height="220" rx="14" fill="#fde68a" />
        <rect x="660" y="250" width="74" height="220" rx="14" fill="#fef3c7" />
        <circle cx="600" cy="360" r="46" fill="#f59e0b" fill-opacity="0.2" />
      `,
    }),
  },
};

export function ImagePlaceholder({ label = "Image", className, category = "france", src }: ImagePlaceholderProps) {
  const fallback = fallbackStyles[category];
  const backgroundImage = src ? `url(${src})` : `url("${fallback.illustration}")`;

  return (
    <div
      className={cn(
        "relative flex min-h-32 overflow-hidden border border-neutral-200 bg-gradient-to-br text-neutral-950",
        src ? "bg-neutral-100 bg-cover bg-center" : cn(fallback.className, "bg-cover bg-center"),
        className,
      )}
      style={{ backgroundImage }}
      role="img"
      aria-label={label}
    >
      {!src ? (
        <>
          <div className="absolute inset-x-0 top-0 h-px bg-white/80" />
          <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full border border-white/70 bg-white/30" />
          <div className="absolute -bottom-10 left-6 h-32 w-32 rounded-full border border-white/70 bg-white/25" />
          <div className={cn("absolute bottom-0 left-0 h-1.5 w-full", fallback.accent)} />
          <div className="relative z-10 flex h-full w-full items-end p-3 sm:p-4">
            <span className="bg-white/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-900 shadow-sm">
              {fallback.label}
            </span>
          </div>
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" aria-hidden="true" />
      )}
    </div>
  );
}

function createFallbackIllustration({
  background,
  foreground,
  detail,
  shapes,
}: {
  background: string;
  foreground: string;
  detail: string;
  shapes: string;
}) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${background}" />
          <stop offset="100%" stop-color="#ffffff" />
        </linearGradient>
      </defs>
      <rect width="1200" height="720" fill="url(#bg)" />
      <circle cx="1040" cy="120" r="92" fill="${detail}" fill-opacity="0.32" />
      <circle cx="220" cy="610" r="124" fill="${foreground}" fill-opacity="0.08" />
      ${shapes}
    </svg>
  `.replace(/\s{2,}/g, " ").trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
