import sharp from "sharp";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "apps", "web", "public", "media", "photos");

const W = 800;
const H = 600;

const categories = {
  france: [
    { name: "paris-skyline", colors: ["#1a3a5c", "#2d6a9f", "#4a90d9"] },
    { name: "heatwave-city", colors: ["#d4a373", "#e9c46a", "#f4a261"] },
    { name: "french-village", colors: ["#6b8e23", "#8fbc8f", "#deb887"] },
    { name: "national-assembly", colors: ["#2c3e50", "#34495e", "#7f8c8d"] },
  ],
  international: [
    { name: "diplomacy-summit", colors: ["#1a365d", "#2c5282", "#3182ce"] },
    { name: "global-map", colors: ["#2d3748", "#4a5568", "#718096"] },
    { name: "europe-security", colors: ["#1e3a5f", "#2d5a8e", "#3b82f6"] },
    { name: "world-flags", colors: ["#1e293b", "#334155", "#475569"] },
  ],
  politique: [
    { name: "social-dialogue-table", colors: ["#1e1b4b", "#312e81", "#4338ca"] },
    { name: "parliament-hemicycle", colors: ["#2d1b69", "#4c1d95", "#6d28d9"] },
    { name: "government-press", colors: ["#1e1b4b", "#3730a3", "#4f46e5"] },
    { name: "election-campaign", colors: ["#881337", "#be123c", "#e11d48"] },
  ],
  tech: [
    { name: "data-center", colors: ["#0f172a", "#1e293b", "#334155"] },
    { name: "ai-network", colors: ["#0f172a", "#1e293b", "#06b6d4"] },
    { name: "server-room", colors: ["#0f172a", "#1e293b", "#2563eb"] },
    { name: "digital-interface", colors: ["#0f172a", "#1e293b", "#6366f1"] },
  ],
  sport: [
    { name: "stadium", colors: ["#1e293b", "#334155", "#eab308"] },
    { name: "football-match", colors: ["#1e293b", "#334155", "#22c55e"] },
    { name: "athletics-track", colors: ["#1e293b", "#334155", "#f97316"] },
    { name: "sports-arena", colors: ["#1e293b", "#334155", "#ef4444"] },
  ],
  science: [
    { name: "laboratory", colors: ["#0f172a", "#1e3a5f", "#10b981"] },
    { name: "research-lab", colors: ["#0f172a", "#1e3a5f", "#3b82f6"] },
    { name: "space-exploration", colors: ["#0f172a", "#1e293b", "#8b5cf6"] },
    { name: "microscope-analysis", colors: ["#0f172a", "#1e3a5f", "#14b8a6"] },
  ],
  culture: [
    { name: "cinema-hall", colors: ["#1a1a2e", "#2d1b69", "#ec4899"] },
    { name: "concert-stage", colors: ["#1a1a2e", "#2d1b69", "#f59e0b"] },
    { name: "art-exhibition", colors: ["#1a1a2e", "#2d1b69", "#a78bfa"] },
    { name: "library-books", colors: ["#1a1a2e", "#2d1b69", "#f97316"] },
  ],
};

function noise(w, h) {
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = Math.floor(Math.random() * 40);
    buf[i * 4 + 1] = Math.floor(Math.random() * 40);
    buf[i * 4 + 2] = Math.floor(Math.random() * 40);
    buf[i * 4 + 3] = Math.floor(Math.random() * 60);
  }
  return buf;
}

function generateCircles(count, w, h, colors) {
  const circles = [];
  for (let i = 0; i < count; i++) {
    const cx = Math.random() * w;
    const cy = Math.random() * h;
    const r = 20 + Math.random() * 120;
    const c = colors[Math.floor(Math.random() * colors.length)];
    circles.push({ cx, cy, r, fill: c, "fill-opacity": 0.08 + Math.random() * 0.12 });
  }
  return circles;
}

function generateRects(count, w, h, colors) {
  const rects = [];
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w * 0.8 + w * 0.1;
    const y = Math.random() * h * 0.8 + h * 0.1;
    const rw = 30 + Math.random() * 180;
    const rh = 20 + Math.random() * 60;
    const c = colors[Math.floor(Math.random() * colors.length)];
    rects.push({ x, y, width: rw, height: rh, fill: c, "fill-opacity": 0.06 + Math.random() * 0.1, rx: 4 });
  }
  return rects;
}

function generateLines(count, w, h) {
  const lines = [];
  for (let i = 0; i < count; i++) {
    const x1 = Math.random() * w;
    const y1 = Math.random() * h;
    const x2 = Math.random() * w;
    const y2 = Math.random() * h;
    lines.push({ x1, y1, x2, y2, stroke: "#ffffff", "stroke-opacity": 0.03 + Math.random() * 0.04, "stroke-width": 1 });
  }
  return lines;
}

function buildSvgOverlay(w, h, colors) {
  const circles = generateCircles(15, w, h, colors);
  const rects = generateRects(8, w, h, colors);
  const lines = generateLines(20, w, h);

  const elements = [
    ...circles.map((c) => `<circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="${c.fill}" fill-opacity="${c["fill-opacity"]}"/>`),
    ...rects.map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${r.fill}" fill-opacity="${r["fill-opacity"]}" rx="${r.rx}"/>`),
    ...lines.map((l) => `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="${l.stroke}" stroke-opacity="${l["stroke-opacity"]}" stroke-width="${l["stroke-width"]}"/>`),
  ];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${elements.join("")}</svg>`;
}

async function generateImage(name, colors, catDir) {
  const outDir = join(OUT, catDir);
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

  const g1 = colors[0], g2 = colors[1], g3 = colors[2];
  const svgOverlay = buildSvgOverlay(W, H, colors);
  const noiseBuf = noise(W, H);

  const composite = [
    { input: Buffer.from(svgOverlay), top: 0, left: 0 },
    {
      input: {
        create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
      },
      top: 0, left: 0,
    },
  ];

  const svgGradient = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${g1}"/>
        <stop offset="50%" stop-color="${g2}"/>
        <stop offset="100%" stop-color="${g3}"/>
      </linearGradient>
      <radialGradient id="glow" cx="30%" cy="20%" r="80%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.15"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
  </svg>`;

  await sharp(Buffer.from(svgGradient))
    .composite([
      { input: Buffer.from(svgOverlay), top: 0, left: 0 },
    ])
    .jpeg({ quality: 85 })
    .toFile(join(outDir, `${name}.jpg`));

  await sharp(Buffer.from(svgGradient))
    .composite([
      { input: Buffer.from(svgOverlay), top: 0, left: 0 },
    ])
    .webp({ quality: 80 })
    .toFile(join(outDir, `${name}.webp`));

  console.log(`  ✓ ${catDir}/${name}`);
}

async function main() {
  console.log("Generating editorial photo bank...\n");

  for (const [cat, images] of Object.entries(categories)) {
    console.log(`\n${cat}:`);
    for (const img of images) {
      await generateImage(img.name, img.colors, cat);
    }
  }

  console.log("\n✓ All photos generated!");
}

main().catch(console.error);
