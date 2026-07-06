const fs = require("fs");
const path = require("path");

const BASE = "public/media/editorial";

const THEMES = {
  defense: { bg1: "#1a2332", bg2: "#2d3a4a", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#dc2626" },
  diplomacy: { bg1: "#1a2a3a", bg2: "#2a3f52", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#2563eb" },
  "politics-reform": { bg1: "#1a1a2e", bg2: "#2a1f3e", ink: "#e2e8f0", mid: "#a5b4fc", soft: "#1e1b4b", accent: "#f59e0b" },
  "social-dialogue": { bg1: "#1e1b3a", bg2: "#2e284a", ink: "#e2e8f0", mid: "#a78bfa", soft: "#1e1b4b", accent: "#8b5cf6" },
  "politics-budget": { bg1: "#1a2332", bg2: "#2a3342", ink: "#e2e8f0", mid: "#64748b", soft: "#1e293b", accent: "#f97316" },
  "politics-election": { bg1: "#1b1b2e", bg2: "#2b1f4e", ink: "#e2e8f0", mid: "#818cf8", soft: "#1e1b4b", accent: "#3b82f6" },
  "politics-parliament": { bg1: "#1a1a2e", bg2: "#2a1b3e", ink: "#e2e8f0", mid: "#c084fc", soft: "#1e1b4b", accent: "#a855f7" },
  cybersecurity: { bg1: "#0a0a1a", bg2: "#1a1a2e", ink: "#e2e8f0", mid: "#4f46e5", soft: "#060614", accent: "#22d3ee" },
  ai: { bg1: "#0a1020", bg2: "#1a2a3a", ink: "#e2e8f0", mid: "#818cf8", soft: "#0f172a", accent: "#06b6d4" },
  software: { bg1: "#0f172a", bg2: "#1e293b", ink: "#e2e8f0", mid: "#64748b", soft: "#0f172a", accent: "#6366f1" },
  geopolitics: { bg1: "#1a2332", bg2: "#2a3f52", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#eab308" },
  space: { bg1: "#050510", bg2: "#0a0a20", ink: "#e2e8f0", mid: "#64748b", soft: "#050510", accent: "#8b5cf6" },
  research: { bg1: "#0f172a", bg2: "#1a2a3a", ink: "#e2e8f0", mid: "#64748b", soft: "#0f172a", accent: "#10b981" },
  health: { bg1: "#1a2a2a", bg2: "#2a3a3a", ink: "#e2e8f0", mid: "#6ee7b7", soft: "#1e293b", accent: "#059669" },
  climate: { bg1: "#1a2332", bg2: "#2a4a5a", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#0ea5e9" },
  education: { bg1: "#1a2a3a", bg2: "#2a3f52", ink: "#e2e8f0", mid: "#93c5fd", soft: "#1e293b", accent: "#3b82f6" },
  economy: { bg1: "#1a2332", bg2: "#2a3a4a", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#f59e0b" },
  justice: { bg1: "#1a1a2e", bg2: "#2a1f3e", ink: "#e2e8f0", mid: "#c084fc", soft: "#1e1b4b", accent: "#ef4444" },
  society: { bg1: "#1a2332", bg2: "#2a3f52", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#14b8a6" },
  france: { bg1: "#1a2a3a", bg2: "#2a3f52", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#dc2626" },
  international: { bg1: "#1a2332", bg2: "#2a3a4a", ink: "#e2e8f0", mid: "#a0aec0", soft: "#1e293b", accent: "#2563eb" },
  tech: { bg1: "#0f172a", bg2: "#1e293b", ink: "#e2e8f0", mid: "#64748b", soft: "#0f172a", accent: "#06b6d4" },
  sport: { bg1: "#1a2a2a", bg2: "#2a3a3a", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#eab308" },
  science: { bg1: "#0f172a", bg2: "#1a2a3a", ink: "#e2e8f0", mid: "#64748b", soft: "#0f172a", accent: "#10b981" },
  culture: { bg1: "#1a1a2e", bg2: "#2a1b3e", ink: "#e2e8f0", mid: "#a78bfa", soft: "#1a1a2e", accent: "#ec4899" },
  football: { bg1: "#1a2a2a", bg2: "#2a3a3a", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#22c55e" },
  athletics: { bg1: "#1a2332", bg2: "#2a3a4a", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#f97316" },
  cinema: { bg1: "#1a1a2e", bg2: "#2a1a3e", ink: "#e2e8f0", mid: "#c084fc", soft: "#1a1a2e", accent: "#ec4899" },
  music: { bg1: "#1a1a2e", bg2: "#2a1b3e", ink: "#e2e8f0", mid: "#f472b6", soft: "#1a1a2e", accent: "#d946ef" },
  literature: { bg1: "#1a1a2e", bg2: "#2a1b3e", ink: "#e2e8f0", mid: "#c084fc", soft: "#1a1a2e", accent: "#a855f7" },
  art: { bg1: "#1a1a2e", bg2: "#2a1b4e", ink: "#e2e8f0", mid: "#f59e0b", soft: "#1a1a2e", accent: "#f97316" },
  media: { bg1: "#1a2332", bg2: "#2a3a4a", ink: "#e2e8f0", mid: "#94a3b8", soft: "#1e293b", accent: "#2563eb" },
};

const STOCK = {};

function grid(p, o = 0.04) {
  let s = "";
  for (let i = 0; i < 12; i++) s += `<line x1="${i*100}" y1="0" x2="${i*100}" y2="720" stroke="${p.ink}" stroke-opacity="${o}" stroke-width="1"/>`;
  for (let i = 0; i < 8; i++) s += `<line x1="0" y1="${i*90}" x2="1200" y2="${i*90}" stroke="${p.ink}" stroke-opacity="${o}" stroke-width="1"/>`;
  return s;
}

function rect(x, y, w, h, r) { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r||0}"/>`; }
function line(x1, y1, x2, y2, sw, o) { return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${sw||2}" stroke-opacity="${o||1}"/>`; }
function c(x, y, r, fill, o) { return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" fill-opacity="${o||1}"/>`; }
function el(cx, cy, rx, ry, fill, o) { return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" fill-opacity="${o||1}"/>`; }
function bars(x, y, heights, w, gap, p, o) {
  return heights.map((h, i) => `<rect x="${x + i*(w+gap)}" y="${y-h}" width="${w}" height="${h}" rx="3" fill="${i%2===0?p.accent:p.mid}" fill-opacity="${o||0.15}"/>`).join("");
}
function cols(x, y, count, w, gap, h, p) {
  return Array.from({length: count}, (_,i) => `<rect x="${x + i*(w+gap)}" y="${y}" width="${w}" height="${h}" rx="4" fill="${p.mid}" fill-opacity="0.08"/>`).join("");
}
function dots(count, x1, y1, x2, y2, r, p, o) {
  return Array.from({length: count}, (_,i) => `<circle cx="${x1 + ((i*137)%(x2-x1))}" cy="${y1 + ((i*89)%(y2-y1))}" r="${r||2}" fill="${p.accent}" fill-opacity="${o||0.2}"/>`).join("");
}

STOCK["defense-nato-summit"] = (p) => `<g>${grid(p)}
  ${cols(180, 300, 8, 90, 20, 300, p)}
  <ellipse cx="600" cy="280" rx="250" ry="100" fill="${p.accent}" fill-opacity="0.08"/>
  ${dots(15, 200, 180, 1000, 200, 2, p, 0.15)}
  <rect x="500" y="190" width="200" height="55" rx="8" fill="${p.mid}" fill-opacity="0.15"/>
  <rect x="530" y="203" width="140" height="8" rx="2" fill="${p.ink}" fill-opacity="0.15"/>
  <rect x="530" y="218" width="100" height="6" rx="2" fill="${p.ink}" fill-opacity="0.1}/>
</g>`;

STOCK["defense-flags-meeting"] = (p) => `<g>${grid(p)}
  <rect x="100" y="260" width="1000" height="380" rx="14" fill="${p.mid}" fill-opacity="0.08"/>
  ${Array.from({length:12}, (_,i) => `<rect x="${180+i*75}" y="380" width="45" height="120" rx="2" fill="${p.ink}" fill-opacity="${0.05+(i%4)*0.015}"/>`).join("")}
  ${Array.from({length:6}, (_,i) => {
    const fc = ["#dc2626","#2563eb","#16a34a","#eab308","#ec4899","#8b5cf6"][i];
    return `<rect x="${180+i*150}" y="300" width="4" height="40" fill="${p.ink}" fill-opacity="0.3"/><rect x="${178+i*150}" y="300" width="32" height="20" rx="2" fill="${fc}" fill-opacity="0.2"/>`;
  }).join("")}
  <rect x="380" y="340" width="440" height="35" rx="6" fill="${p.ink}" fill-opacity="0.06"/>
</g>`;

STOCK["defense-strategic-map"] = (p) => `<g>${grid(p)}
  <rect x="150" y="200" width="900" height="340" rx="12" fill="${p.mid}" fill-opacity="0.06"/>
  ${Array.from({length: 40}, (_,i) => `<circle cx="${200+((i*73)%800)}" cy="${230+((i*47)%280)}" r="${2+(i%3)}" fill="${p.ink}" fill-opacity="${0.06+(i%4)*0.03}"/>`).join("")}
  <ellipse cx="350" cy="300" rx="100" ry="60" fill="${p.accent}" fill-opacity="0.06"/>
  <ellipse cx="650" cy="280" rx="120" ry="70" fill="${p.accent}" fill-opacity="0.05"/>
  <ellipse cx="850" cy="350" rx="80" ry="50" fill="${p.accent}" fill-opacity="0.07"/>
  ${Array.from({length:8}, (_,i) => `<line x1="${350+(i%3)*150}" y1="${500}" x2="${200+((i*83)%600)}" y2="${240+((i*41)%100)}" stroke="${p.accent}" stroke-width="1.5" stroke-opacity="0.08"/>`).join("")}
</g>`;

STOCK["defense-european-security"] = (p) => `<g>${grid(p)}
  ${cols(160, 320, 6, 130, 40, 280, p)}
  <ellipse cx="600" cy="400" rx="200" ry="80" fill="${p.accent}" fill-opacity="0.06"/>
  <circle cx="600" cy="390" r="45" fill="none" stroke="${p.ink}" stroke-width="1.5" stroke-opacity="0.12"/>
  <circle cx="600" cy="390" r="30" fill="none" stroke="${p.ink}" stroke-width="1" stroke-opacity="0.08"/>
  ${Array.from({length:10}, (_,i) => {
    const a = i*36*Math.PI/180;
    return `<line x1="${600+30*Math.cos(a)}" y1="${390+30*Math.sin(a)}" x2="${600+45*Math.cos(a)}" y2="${390+45*Math.sin(a)}" stroke="${p.ink}" stroke-width="1" stroke-opacity="0.12"/>`;
  }).join("")}
</g>`;

STOCK["diplomacy-summit-table"] = (p) => `<g>${grid(p)}
  <rect x="250" y="320" width="700" height="320" rx="20" fill="${p.mid}" fill-opacity="0.06"/>
  <ellipse cx="600" cy="400" rx="280" ry="80" fill="${p.mid}" fill-opacity="0.08"/>
  ${Array.from({length:8}, (_,i) => `<rect x="${260+i*85}" y="390" width="55" height="120" rx="4" fill="${p.ink}" fill-opacity="${0.06+(i%3)*0.02}"/>`).join("")}
  <rect x="400" y="330" width="400" height="35" rx="6" fill="${p.ink}" fill-opacity="0.08"/>
</g>`;

STOCK["diplomacy-negotiation"] = (p) => `<g>${grid(p)}
  <rect x="120" y="280" width="960" height="360" rx="16" fill="${p.mid}" fill-opacity="0.07"/>
  <rect x="340" y="340" width="520" height="55" rx="27" fill="${p.mid}" fill-opacity="0.1"/>
  ${Array.from({length:8}, (_,i) => `<circle cx="${380+i*65}" cy="367" r="${9+Math.sin(i)*2}" fill="${p.ink}" fill-opacity="0.08"/>`).join("")}
  ${Array.from({length:6}, (_,i) => `<rect x="${200+i*140}" y="420" width="100" height="60" rx="4" fill="${p.ink}" fill-opacity="0.05"/><rect x="${210+i*140}" y="428" width="80" height="8" rx="2" fill="${p.ink}" fill-opacity="0.08"/>`).join("")}
</g>`;

STOCK["politics-reform-documents"] = (p) => `<g>${grid(p)}
  ${Array.from({length:5}, (_,i) => {
    const x = 250+i*170, y = 280+i*12;
    return `<rect x="${x}" y="${y}" width="200" height="280" rx="5" fill="${p.ink}" fill-opacity="${0.05+i*0.012}" transform="rotate(${-5+i*2},${x+100},${y+140})"/><rect x="${x+20}" y="${y+30}" width="160" height="10" rx="3" fill="${p.ink}" fill-opacity="${0.06+i*0.015}" transform="rotate(${-5+i*2},${x+100},${y+140})"/>`;
  }).join("")}
  <rect x="540" y="240" width="120" height="8" rx="3" fill="${p.accent}" fill-opacity="0.2"/>
</g>`;

STOCK["politics-reform-assembly"] = (p) => `<g>${grid(p)}
  <rect x="300" y="180" width="600" height="30" rx="6" fill="${p.accent}" fill-opacity="0.12"/>
  ${Array.from({length:30}, (_,i) => {
    const a = ((i*12-170)*Math.PI)/180;
    const r = 190+i*5;
    return `<rect x="${600+r*Math.cos(a)-12}" y="${400+r*Math.sin(a)-16}" width="24" height="32" rx="3" fill="${p.ink}" fill-opacity="${0.05+(i%5)*0.01}"/>`;
  }).join("")}
  <rect x="540" y="440" width="120" height="50" rx="6" fill="${p.ink}" fill-opacity="0.08"/>
</g>`;

STOCK["social-dialogue-table"] = (p) => `<g>${grid(p)}
  <ellipse cx="600" cy="420" rx="300" ry="110" fill="${p.mid}" fill-opacity="0.06"/>
  <rect x="400" y="360" width="400" height="40" rx="8" fill="${p.ink}" fill-opacity="0.08"/>
  ${Array.from({length:7}, (_,i) => {
    const a = ((i*40-120)*Math.PI)/180;
    return `<rect x="${600+220*Math.cos(a)-16}" y="${420+80*Math.sin(a)-20}" width="32" height="40" rx="4" fill="${p.ink}" fill-opacity="${0.06+i*0.01}"/>`;
  }).join("")}
  <rect x="480" y="300" width="240" height="30" rx="6" fill="${p.accent}" fill-opacity="0.1"/>
</g>`;

STOCK["politics-budget-charts"] = (p) => `<g>${grid(p)}
  <rect x="200" y="200" width="800" height="360" rx="14" fill="${p.mid}" fill-opacity="0.06"/>
  ${bars(280, 480, [60,120,80,160,100,200,140,180,90,150], 50, 20, p, 0.15)}
  <rect x="240" y="500" width="720" height="3" rx="1" fill="${p.ink}" fill-opacity="0.1"/>
  <rect x="240" y="200" width="3" height="300" fill="${p.ink}" fill-opacity="0.08"/>
  <path d="M280,480 Q400,350 500,420 Q600,280 700,380 Q800,300 900,350" fill="none" stroke="${p.accent}" stroke-width="3" stroke-opacity="0.2"/>
</g>`;

STOCK["politics-election-urn"] = (p) => `<g>${grid(p)}
  <rect x="480" y="200" width="240" height="50" rx="6" fill="${p.ink}" fill-opacity="0.08"/>
  ${Array.from({length:8}, (_,i) => `<rect x="${160+i*110}" y="320" width="80" height="70" rx="6" fill="${p.ink}" fill-opacity="0.06"/><rect x="${170+i*110}" y="330" width="60" height="8" rx="2" fill="${p.ink}" fill-opacity="0.08"/><rect x="${170+i*110}" y="348" width="45" height="6" rx="2" fill="${p.ink}" fill-opacity="0.05"/>`).join("")}
  <rect x="520" y="420" width="160" height="100" rx="6" fill="${p.mid}" fill-opacity="0.08"/>
  <rect x="530" y="430" width="140" height="12" rx="3" fill="${p.ink}" fill-opacity="0.1"/>
</g>`;

STOCK["politics-parliament-hemicycle"] = (p) => `<g>${grid(p)}
  ${Array.from({length:28}, (_,i) => {
    const a = ((i*13-175)*Math.PI)/180;
    const r = 180+i*5;
    return `<rect x="${600+r*Math.cos(a)-14}" y="${400+r*Math.sin(a)-18}" width="28" height="36" rx="4" fill="${p.ink}" fill-opacity="${0.05+(i%4)*0.015}"/>`;
  }).join("")}
  <rect x="280" y="180" width="640" height="40" rx="8" fill="${p.accent}" fill-opacity="0.12"/>
  <rect x="330" y="192" width="540" height="10" rx="3" fill="${p.ink}" fill-opacity="0.1"/>
</g>`;

STOCK["cybersecurity-server"] = (p) => `<g>${grid(p)}
  <rect x="280" y="180" width="640" height="440" rx="14" fill="${p.mid}" fill-opacity="0.05"/>
  <rect x="280" y="180" width="640" height="40" rx="8" fill="${p.accent}" fill-opacity="0.12"/>
  ${Array.from({length:3}, (_,i) => Array.from({length:5}, (_,j) => {
    const rx = 330+j*125, ry = 250+i*90;
    return `<rect x="${rx}" y="${ry}" width="90" height="55" rx="4" fill="${p.ink}" fill-opacity="0.05"/><circle cx="${rx+80}" cy="${ry+27}" r="5" fill="${p.accent}" fill-opacity="0.25"/>`;
  }).join("")).join("")}
  <rect x="600" y="380" width="10" height="10" rx="2" fill="${p.accent}" fill-opacity="0.4"/>
  <rect x="620" y="420" width="10" height="10" rx="2" fill="${p.accent}" fill-opacity="0.3"/>
  <rect x="640" y="460" width="10" height="10" rx="2" fill="${p.accent}" fill-opacity="0.2"/>
</g>`;

STOCK["ai-data-center"] = (p) => `<g>${grid(p)}
  ${Array.from({length:5}, (_,i) => Array.from({length:6}, (_,j) => {
    const rx = 200+i*180, ry = 260+j*55;
    const leds = Array.from({length:8}, (_,k) => `<circle cx="${rx+15+k*18}" cy="${ry+22}" r="3" fill="${k%2===0?p.accent:p.ink}" fill-opacity="${k%2===0?0.3:0.05}"/>`).join("");
    return `<rect x="${rx}" y="${ry}" width="145" height="30" rx="3" fill="${p.ink}" fill-opacity="0.04"/>${leds}`;
  }).join("")).join("")}
</g>`;

STOCK["ai-server-room"] = (p) => `<g>${grid(p)}
  ${Array.from({length:4}, (_,i) => `<rect x="${200+i*220}" y="200" width="180" height="400" rx="8" fill="${p.mid}" fill-opacity="0.05"/>`).join("")}
  ${Array.from({length:4}, (_,i) => Array.from({length:10}, (_,j) => {
    const rx = 215+i*220, ry = 220+j*32;
    return `<rect x="${rx}" y="${ry}" width="150" height="20" rx="2" fill="${p.ink}" fill-opacity="${0.04+j%2*0.02}"/><circle cx="${rx+140}" cy="${ry+10}" r="3" fill="${(i+j)%2===0?p.accent:p.ink}" fill-opacity="${(i+j)%2===0?0.3:0.05}"/>`;
  }).join("")).join("")}
</g>`;

STOCK["ai-neural-network"] = (p) => `<g>${grid(p)}
  ${Array.from({length:8}, (_,i) => Array.from({length:6}, (_,j) => {
    return `<circle cx="${250+i*100}" cy="${220+j*70}" r="${4+Math.sin(i*j)*3}" fill="${(i+j)%2===0?p.accent:p.ink}" fill-opacity="${0.08+Math.sin(i*j)*0.04}"/>`;
  }).join("")).join("")}
  ${Array.from({length:20}, (_,i) => {
    const x1 = 250+((i*73)%700), y1 = 220+((i*47)%350);
    const x2 = 250+((i*91)%700), y2 = 220+((i*59)%350);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.accent}" stroke-width="1" stroke-opacity="0.04"/>`;
  }).join("")}
</g>`;

STOCK["software-interface"] = (p) => `<g>${grid(p)}
  <rect x="150" y="180" width="900" height="460" rx="14" fill="${p.mid}" fill-opacity="0.04"/>
  <rect x="180" y="210" width="220" height="45" rx="6" fill="${p.ink}" fill-opacity="0.06"/>
  <rect x="430" y="210" width="550" height="45" rx="6" fill="${p.ink}" fill-opacity="0.04"/>
  ${Array.from({length:4}, (_,i) => `<rect x="${190+i*220}" y="290" width="180" height="130" rx="8" fill="${p.ink}" fill-opacity="0.04"/><rect x="${200+i*220}" y="300" width="160" height="12" rx="3" fill="${p.ink}" fill-opacity="0.05"/><rect x="${200+i*220}" y="325}" width="100" height="8" rx="2" fill="${p.ink}" fill-opacity="0.03"/>`).join("")}
  <rect x="190" y="460" width="820" height="60" rx="8" fill="${p.accent}" fill-opacity="0.06"/>
</g>`;

STOCK["geopolitics-world-map"] = (p) => `<g>${grid(p)}
  ${[[300,250,180,140],[350,220,120,160],[420,380,90,110],[580,240,220,170],[750,280,130,140],[530,440,280,140],[660,190,70,70],[830,330,100,190],[180,380,100,80]].map(([cx,cy,rx,ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${p.ink}" fill-opacity="0.05"/>`).join("")}
  ${dots(40, 200, 200, 1000, 500, 2, p, 0.15)}
  <line x1="350" y1="360" x2="850" y2="280" stroke="${p.accent}" stroke-width="2" stroke-opacity="0.15" stroke-dasharray="6 8"/>
  <line x1="250" y1="300" x2="700" y2="400" stroke="${p.accent}" stroke-width="1.5" stroke-opacity="0.1" stroke-dasharray="4 6"/>
</g>`;

STOCK["space-satellite"] = (p) => `<g>${grid(p)}
  ${dots(80, 50, 50, 1150, 670, 1.5, p, 0.25)}
  <ellipse cx="600" cy="360" rx="140" ry="90" fill="${p.mid}" fill-opacity="0.06"/>
  <ellipse cx="600" cy="360" rx="100" ry="60" fill="${p.accent}" fill-opacity="0.05"/>
  ${Array.from({length:6}, (_,i) => {
    const a = i*60*Math.PI/180;
    return `<ellipse cx="${600+200*Math.cos(a)}" cy="${360+200*Math.sin(a)}" rx="15" ry="8" fill="${p.ink}" fill-opacity="0.04"/>`;
  }).join("")}
  <rect x="560" y="320" width="80" height="50" rx="4" fill="${p.mid}" fill-opacity="0.08"/>
  <rect x="575" y="300" width="50" height="20" rx="3" fill="${p.accent}" fill-opacity="0.12"/>
</g>`;

STOCK["research-laboratory"] = (p) => `<g>${grid(p)}
  ${Array.from({length:6}, (_,i) => `<rect x="${160+i*160}" y="360" width="100" height="${150+Math.sin(i)*20}" rx="6" fill="${p.ink}" fill-opacity="0.04"/><circle cx="${210+i*160}" cy="350" r="16" fill="${p.accent}" fill-opacity="0.06"/>`).join("")}
  <rect x="540" y="480" width="120" height="8" rx="3" fill="${p.ink}" fill-opacity="0.1"/>
  <path d="M580 320 L560 400 L640 400 L620 320" fill="${p.accent}" fill-opacity="0.08"/>
</g>`;

STOCK["health-medical"] = (p) => `<g>${grid(p)}
  <rect x="300" y="240" width="600" height="360" rx="14" fill="${p.mid}" fill-opacity="0.05"/>
  ${Array.from({length:4}, (_,i) => `<rect x="${360+i*140}" y="300" width="100" height="70" rx="6" fill="${p.ink}" fill-opacity="0.04"/><rect x="${370+i*140}" y="310" width="80" height="8" rx="2" fill="${p.ink}" fill-opacity="0.06"/>`).join("")}
  <path d="M420 460 L600 350 L780 460" fill="none" stroke="${p.accent}" stroke-width="3" stroke-opacity="0.15"/>
  <circle cx="600" cy="280" r="35" fill="${p.accent}" fill-opacity="0.08"/>
  <rect x="500" y="420" width="200" height="60" rx="8" fill="${p.ink}" fill-opacity="0.05"/>
</g>`;

STOCK["climate-weather"] = (p) => `<g>${grid(p)}
  ${Array.from({length:20}, (_,i) => `<rect x="${100+i*55}" y="${280+Math.sin(i*0.7)*50}" width="25" height="${200+Math.sin(i*0.3)*40}" rx="3" fill="${p.ink}" fill-opacity="0.04"/>`).join("")}
  <path d="M80,460 Q400,280 600,420 Q800,560 1120,380" fill="none" stroke="${p.accent}" stroke-width="3" stroke-opacity="0.2"/>
  <circle cx="600" cy="240" r="55" fill="${p.mid}" fill-opacity="0.06"/>
  <circle cx="600" cy="240" r="40" fill="none" stroke="${p.accent}" stroke-width="2" stroke-opacity="0.12"/>
</g>`;

STOCK["education-school"] = (p) => `<g>${grid(p)}
  <rect x="380" y="220" width="440" height="360" rx="10" fill="${p.mid}" fill-opacity="0.05"/>
  <polygon points="380,220 600,160 820,220" fill="${p.accent}" fill-opacity="0.1"/>
  ${Array.from({length:4}, (_,i) => `<rect x="${430+i*100}" y="270" width="70" height="160" rx="4" fill="${p.ink}" fill-opacity="0.05"/>`).join("")}
  <rect x="430" y="460" width="340" height="40" rx="4" fill="${p.ink}" fill-opacity="0.04"/>
</g>`;

STOCK["economy-stocks"] = (p) => `<g>${grid(p)}
  <rect x="180" y="200" width="840" height="380" rx="14" fill="${p.mid}" fill-opacity="0.05"/>
  ${bars(250, 520, [40,90,60,140,80,180,100,220,120,160], 45, 15, p, 0.15)}
  <rect x="220" y="540" width="760" height="3" rx="1" fill="${p.ink}" fill-opacity="0.08"/>
  <rect x="220" y="200" width="3" height="340" fill="${p.ink}" fill-opacity="0.05"/>
  <path d="M250,500 Q380,380 500,460 Q600,300 700,400 Q800,320 900,370" fill="none" stroke="${p.accent}" stroke-width="3" stroke-opacity="0.2"/>
</g>`;

STOCK["justice-court"] = (p) => `<g>${grid(p)}
  <rect x="480" y="220" width="240" height="420" rx="8" fill="${p.mid}" fill-opacity="0.08"/>
  <polygon points="520,220 680,220 600,170" fill="${p.accent}" fill-opacity="0.15"/>
  <rect x="280" y="350" width="640" height="4" rx="2" fill="${p.ink}" fill-opacity="0.12"/>
  ${Array.from({length:3}, (_,i) => `<rect x="${330+i*200}" y="380" width="140" height="180" rx="4" fill="${p.ink}" fill-opacity="0.04"/>`).join("")}
  <rect x="580" y="280" width="40" height="60" rx="4" fill="${p.ink}" fill-opacity="0.06"/>
</g>`;

STOCK["society-protest"] = (p) => `<g>${grid(p)}
  ${Array.from({length:12}, (_,i) => `<circle cx="${200+i*75}" cy="460" r="${16+Math.sin(i)*3}" fill="${p.ink}" fill-opacity="${0.05+i*0.008}"/>`).join("")}
  <rect x="280" y="300" width="640" height="160" rx="10" fill="${p.ink}" fill-opacity="0.04"/>
  <rect x="340" y="320" width="520" height="60" rx="6" fill="${p.ink}" fill-opacity="0.03"/>
  ${Array.from({length:5}, (_,i) => `<rect x="${380+i*100}" y="330" width="40" height="40" rx="3" fill="${p.accent}" fill-opacity="${0.06+i*0.02}"/>`).join("")}
</g>`;

// Category stock images
STOCK["france-cityscape"] = (p) => `<g>${grid(p)}
  ${Array.from({length:10}, (_,i) => {
    const h = 150+Math.floor(i*25+Math.sin(i)*40);
    return `<rect x="${70+i*110}" y="${520-h}" width="${55+(i%3)*15}" height="${h}" rx="3" fill="${p.ink}" fill-opacity="${0.06+(i%4)*0.015}"/>`;
  }).join("")}
  ${Array.from({length:15}, (_,i) => {
    const bx = 85+Math.floor(i/3)*110+(i%3)*25;
    const by = 490-[180,220,150,260,200,240,170,210,190,230][Math.floor(i/3)]+30+(i%3)*25;
    return by>150?`<rect x="${bx}" y="${by}" width="10" height="7" rx="2" fill="${p.accent}" fill-opacity="0.15"/>`:"";
  }).join("")}
</g>`;

STOCK["france-institution"] = (p) => `<g>${grid(p)}
  <rect x="220" y="260" width="760" height="380" rx="10" fill="${p.mid}" fill-opacity="0.08"/>
  ${cols(280, 300, 6, 80, 30, 280, p)}
  <polygon points="220,260 600,170 980,260" fill="${p.accent}" fill-opacity="0.15"/>
  <rect x="560" y="360" width="80" height="40" rx="4" fill="${p.ink}" fill-opacity="0.1"/>
</g>`;

STOCK["international-summit"] = (p) => `<g>${grid(p)}
  <rect x="160" y="280" width="880" height="360" rx="16" fill="${p.mid}" fill-opacity="0.06"/>
  ${cols(220, 340, 8, 70, 30, 260, p)}
  <rect x="360" y="300" width="480" height="30" rx="6" fill="${p.ink}" fill-opacity="0.06"/>
  ${Array.from({length:5}, (_,i) => {
    const fc = ["#dc2626","#2563eb","#16a34a","#eab308","#ec4899"][i];
    return `<rect x="${210+i*170}" y="310" width="3" height="30" fill="${p.ink}" fill-opacity="0.2"/><rect x="${208+i*170}" y="310" width="28" height="16" rx="2" fill="${fc}" fill-opacity="0.18"/>`;
  }).join("")}
</g>`;

STOCK["tech-datacenter"] = (p) => `<g>${grid(p)}
  ${Array.from({length:4}, (_,i) => Array.from({length:8}, (_,j) => {
    const rx = 220+i*200, ry = 240+j*40;
    const leds = Array.from({length:6}, (_,k) => `<circle cx="${rx+15+k*22}" cy="${ry+15}" r="3" fill="${k%2===0?p.accent:p.ink}" fill-opacity="${k%2===0?0.25:0.04}"/>`).join("");
    return `<rect x="${rx}" y="${ry}" width="140" height="24" rx="2" fill="${p.ink}" fill-opacity="0.04"/>${leds}`;
  }).join("")).join("")}
</g>`;

STOCK["sport-stadium"] = (p) => `<g>${grid(p)}
  <ellipse cx="600" cy="400" rx="400" ry="250" fill="${p.mid}" fill-opacity="0.04"/>
  <ellipse cx="600" cy="400" rx="340" ry="190" fill="none" stroke="${p.ink}" stroke-width="1.5" stroke-opacity="0.06"/>
  <ellipse cx="600" cy="400" rx="270" ry="140" fill="none" stroke="${p.ink}" stroke-width="1" stroke-opacity="0.05"/>
  <ellipse cx="600" cy="400" rx="180" ry="90" fill="${p.accent}" fill-opacity="0.04"/>
  ${Array.from({length:20}, (_,i) => {
    const a = i*18*Math.PI/180;
    return `<line x1="${600+340*Math.cos(a)}" y1="${400+340*Math.sin(a)}" x2="${600+400*Math.cos(a)}" y2="${400+400*Math.sin(a)}" stroke="${p.accent}" stroke-width="1.5" stroke-opacity="0.05"/>`;
  }).join("")}
</g>`;

STOCK["science-microscope"] = (p) => `<g>${grid(p)}
  <rect x="520" y="260" width="160" height="340" rx="8" fill="${p.mid}" fill-opacity="0.05"/>
  <circle cx="600" cy="300" r="30" fill="${p.accent}" fill-opacity="0.06"/>
  <rect x="540" y="350" width="120" height="5" rx="2" fill="${p.ink}" fill-opacity="0.08"/>
  ${Array.from({length:5}, (_,i) => `<circle cx="${592+i*6}" cy="${296+i*4}" r="2.5" fill="${p.ink}" fill-opacity="0.1"/>`).join("")}
  <rect x="580" y="420" width="40" height="60" rx="4" fill="${p.ink}" fill-opacity="0.05"/>
</g>`;

STOCK["culture-stage"] = (p) => `<g>${grid(p)}
  <rect x="120" y="460" width="960" height="30" rx="4" fill="${p.mid}" fill-opacity="0.06"/>
  ${Array.from({length:16}, (_,i) => {
    const a = ((i*22-180)*Math.PI)/180;
    const r = 130+i*12;
    return `<rect x="${600+r*Math.cos(a)-10}" y="${400+r*Math.sin(a)-14}" width="20" height="28" rx="2" fill="${p.ink}" fill-opacity="${0.03+(i%5)*0.008}"/>`;
  }).join("")}
  <rect x="420" y="400" width="360" height="40" rx="6" fill="${p.accent}" fill-opacity="0.08"/>
</g>`;

STOCK["culture-museum"] = (p) => `<g>${grid(p)}
  <polygon points="220,240 600,170 980,240 980,560 220,560" fill="${p.mid}" fill-opacity="0.05"/>
  <polygon points="260,240 600,185 940,240" fill="${p.accent}" fill-opacity="0.06"/>
  <rect x="220" y="240" width="760" height="3" fill="${p.ink}" fill-opacity="0.08"/>
  ${Array.from({length:4}, (_,i) => `<rect x="${320+i*150}" y="310" width="100" height="190" rx="4" fill="${p.ink}" fill-opacity="0.04"/>`).join("")}
  <rect x="370" y="540" width="460" height="6" rx="3" fill="${p.ink}" fill-opacity="0.06"/>
</g>`;

STOCK["music-concert"] = (p) => `<g>${grid(p)}
  ${Array.from({length:12}, (_,i) => `<rect x="${150+i*85}" y="${260+Math.sin(i)*45}" width="50" height="${190+Math.cos(i)*35}" rx="4" fill="${p.ink}" fill-opacity="${0.04+(i%3)*0.015}"/>`).join("")}
  ${Array.from({length:6}, (_,i) => `<circle cx="${175+i*85}" cy="${235+Math.sin(i)*45}" r="16" fill="${p.accent}" fill-opacity="0.08"/>`).join("")}
</g>`;

STOCK["cinema-screen"] = (p) => `<g>${grid(p)}
  <rect x="180" y="180" width="840" height="440" rx="14" fill="${p.mid}" fill-opacity="0.04"/>
  <rect x="230" y="220" width="740" height="340" rx="8" fill="${p.ink}" fill-opacity="0.06"/>
  ${Array.from({length:8}, (_,i) => `<rect x="${280+i*85}" y="${250+i*3}" width="50" height="${70+i*2}" rx="3" fill="${p.ink}" fill-opacity="${0.02+i*0.004}"/>`).join("")}
  ${Array.from({length:10}, (_,i) => `<rect x="${250+i*68}" y="480" width="50" height="30" rx="6" fill="${p.ink}" fill-opacity="${0.04-(i%3)*0.01}"/>`).join("")}
</g>`;

STOCK["literature-books"] = (p) => `<g>${grid(p)}
  ${Array.from({length:10}, (_,i) => {
    const x = 210+i*85, y = 260+i*10;
    return `<rect x="${x}" y="${y}" width="60" height="${340-i*12}" rx="3" fill="${p.ink}" fill-opacity="${0.04+i*0.008}"/><rect x="${x+8}" y="${y+15}" width="44" height="8" rx="2" fill="${p.accent}" fill-opacity="${0.08+i*0.015}"/>`;
  }).join("")}
</g>`;

STOCK["art-exhibition"] = (p) => `<g>${grid(p)}
  <rect x="100" y="200" width="1000" height="420" rx="10" fill="${p.mid}" fill-opacity="0.04"/>
  ${Array.from({length:3}, (_,i) => `<rect x="${200+i*350}" y="250" width="250" height="250" rx="6" fill="${p.ink}" fill-opacity="0.04"/><rect x="${210+i*350}" y="260}" width="30" height="230" fill="${p.accent}" fill-opacity="0.06"/><rect x="${410+i*350}" y="310}" width="30" height="180" fill="${p.accent}" fill-opacity="0.04"/>`).join("")}
  ${Array.from({length:8}, (_,i) => `<circle cx="${200+((i*137)%800)}" cy="530" r="${15+Math.sin(i)*3}" fill="${p.ink}" fill-opacity="0.04"/>`).join("")}
</g>`;

STOCK["media-newsroom"] = (p) => `<g>${grid(p)}
  ${Array.from({length:5}, (_,i) => `<rect x="${140+i*200}" y="${240+i*12}" width="170" height="${450-i*30}" rx="4" fill="${p.ink}" fill-opacity="${0.04+i*0.01}"/><rect x="${155+i*200}" y="${270+i*12}" width="140" height="70" rx="3" fill="${p.ink}" fill-opacity="0.03"/><rect x="${155+i*200}" y="${360+i*12}" width="140}" height="8" rx="2" fill="${p.accent}" fill-opacity="0.1"/>`).join("")}
</g>`;

STOCK["football-match"] = (p) => `<g>${grid(p)}
  <ellipse cx="600" cy="400" rx="380" ry="220" fill="${p.mid}" fill-opacity="0.04"/>
  <ellipse cx="600" cy="400" rx="320" ry="170" fill="none" stroke="${p.ink}" stroke-width="1.5" stroke-opacity="0.05"/>
  <ellipse cx="600" cy="400" rx="180" ry="90" fill="${p.accent}" fill-opacity="0.04"/>
  <rect x="600" y="310" width="2" height="180" fill="${p.ink}" stroke-opacity="0.08"/>
  <ellipse cx="600" cy="400" rx="45" ry="30" fill="none" stroke="${p.ink}" stroke-width="2" stroke-opacity="0.1"/>
  ${Array.from({length:16}, (_,i) => {
    const a = i*22*Math.PI/180;
    return `<line x1="${600+320*Math.cos(a)}" y1="${400+320*Math.sin(a)}" x2="${600+380*Math.cos(a)}" y2="${400+380*Math.sin(a)}" stroke="${p.accent}" stroke-width="1.5" stroke-opacity="0.05"/>`;
  }).join("")}
</g>`;

STOCK["athletics-competition"] = (p) => `<g>${grid(p)}
  ${Array.from({length:10}, (_,i) => `<rect x="${150+i*100}" y="${360+Math.sin(i)*15}" width="55" height="${140+Math.cos(i)*25}" rx="3" fill="${p.ink}" fill-opacity="${0.04+(i%3)*0.015}"/>`).join("")}
  <rect x="120" y="480" width="960" height="3" rx="1" fill="${p.accent}" fill-opacity="0.15"/>
  <path d="M120,510 Q300,440 600,500 Q900,460 1080,510" fill="none" stroke="${p.ink}" stroke-width="1.5" stroke-opacity="0.08"/>
</g>`;

/* --- Assemble --- */
function write(fullPath, palette, stockFn, alt) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="s" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${palette.bg1}"/><stop offset="100%" stop-color="${palette.bg2}"/></linearGradient>
<linearGradient id="sc" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="60%" stop-color="${palette.ink}" stop-opacity="0"/><stop offset="100%" stop-color="${palette.ink}" stop-opacity="0.35"/></linearGradient>
</defs>
<rect width="1200" height="720" fill="url(#s)"/>
<rect width="1200" height="720" fill="url(#sc)"/>
${stockFn(palette)}
</svg>`;
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, svg, "utf-8");
  console.log(`${fullPath}`);
}

/* --- Generate --- */
const DEFENSE_DIR = `${BASE}/defense`;
write(`${DEFENSE_DIR}/nato-summit.svg`, THEMES.defense, STOCK["defense-nato-summit"], "NATO summit");
write(`${DEFENSE_DIR}/flags-meeting.svg`, THEMES.defense, STOCK["defense-flags-meeting"], "Flags meeting");
write(`${DEFENSE_DIR}/strategic-map.svg`, THEMES.defense, STOCK["defense-strategic-map"], "Strategic map");
write(`${DEFENSE_DIR}/european-security.svg`, THEMES.defense, STOCK["defense-european-security"], "European security");

const DIPLOMACY_DIR = `${BASE}/diplomacy`;
write(`${DIPLOMACY_DIR}/summit-table.svg`, THEMES.diplomacy, STOCK["diplomacy-summit-table"], "Diplomacy summit");
write(`${DIPLOMACY_DIR}/negotiation.svg`, THEMES.diplomacy, STOCK["diplomacy-negotiation"], "Negotiation");

const POLITICS_DIR = `${BASE}/politics`;
write(`${POLITICS_DIR}/reform-documents.svg`, THEMES["politics-reform"], STOCK["politics-reform-documents"], "Reform documents");
write(`${POLITICS_DIR}/reform-assembly.svg`, THEMES["politics-reform"], STOCK["politics-reform-assembly"], "Assembly");
write(`${POLITICS_DIR}/social-dialogue.svg`, THEMES["social-dialogue"], STOCK["social-dialogue-table"], "Social dialogue");
write(`${POLITICS_DIR}/budget-charts.svg`, THEMES["politics-budget"], STOCK["politics-budget-charts"], "Budget charts");
write(`${POLITICS_DIR}/election-urn.svg`, THEMES["politics-election"], STOCK["politics-election-urn"], "Election");
write(`${POLITICS_DIR}/hemicycle.svg`, THEMES["politics-parliament"], STOCK["politics-parliament-hemicycle"], "Parliament hemicycle");

const CYBER_DIR = `${BASE}/cybersecurity`;
write(`${CYBER_DIR}/server-room.svg`, THEMES.cybersecurity, STOCK["cybersecurity-server"], "Cybersecurity server");

const AI_DIR = `${BASE}/ai`;
write(`${AI_DIR}/data-center.svg`, THEMES.ai, STOCK["ai-data-center"], "AI data center");
write(`${AI_DIR}/server-room.svg`, THEMES.ai, STOCK["ai-server-room"], "AI server room");
write(`${AI_DIR}/neural-network.svg`, THEMES.ai, STOCK["ai-neural-network"], "Neural network");

const SOFTWARE_DIR = `${BASE}/software`;
write(`${SOFTWARE_DIR}/interface.svg`, THEMES.software, STOCK["software-interface"], "Software interface");

const GEOPOL_DIR = `${BASE}/geopolitics`;
write(`${GEOPOL_DIR}/world-map.svg`, THEMES.geopolitics, STOCK["geopolitics-world-map"], "World map");

const SPACE_DIR = `${BASE}/space`;
write(`${SPACE_DIR}/satellite.svg`, THEMES.space, STOCK["space-satellite"], "Space satellite");

const RESEARCH_DIR = `${BASE}/research`;
write(`${RESEARCH_DIR}/laboratory.svg`, THEMES.research, STOCK["research-laboratory"], "Research laboratory");

const HEALTH_DIR = `${BASE}/health`;
write(`${HEALTH_DIR}/medical.svg`, THEMES.health, STOCK["health-medical"], "Medical");

const CLIMATE_DIR = `${BASE}/climate`;
write(`${CLIMATE_DIR}/weather.svg`, THEMES.climate, STOCK["climate-weather"], "Climate weather");

const EDUCATION_DIR = `${BASE}/education`;
write(`${EDUCATION_DIR}/school.svg`, THEMES.education, STOCK["education-school"], "Education");

const ECONOMY_DIR = `${BASE}/economy`;
write(`${ECONOMY_DIR}/stocks.svg`, THEMES.economy, STOCK["economy-stocks"], "Economy stocks");

const JUSTICE_DIR = `${BASE}/justice`;
write(`${JUSTICE_DIR}/court.svg`, THEMES.justice, STOCK["justice-court"], "Justice court");

const SOCIETY_DIR = `${BASE}/society`;
write(`${SOCIETY_DIR}/protest.svg`, THEMES.society, STOCK["society-protest"], "Society");

// Category stock images
write(`${BASE}/france/cityscape.svg`, THEMES.france, STOCK["france-cityscape"], "France cityscape");
write(`${BASE}/france/institution.svg`, THEMES.france, STOCK["france-institution"], "France institution");
write(`${BASE}/international/summit.svg`, THEMES.international, STOCK["international-summit"], "International summit");
write(`${BASE}/tech/datacenter.svg`, THEMES.tech, STOCK["tech-datacenter"], "Tech datacenter");
write(`${BASE}/sport/stadium.svg`, THEMES.sport, STOCK["sport-stadium"], "Sport stadium");
write(`${BASE}/science/microscope.svg`, THEMES.science, STOCK["science-microscope"], "Science microscope");
write(`${BASE}/culture/stage.svg`, THEMES.culture, STOCK["culture-stage"], "Culture stage");
write(`${BASE}/culture/museum.svg`, THEMES.culture, STOCK["culture-museum"], "Culture museum");
write(`${BASE}/culture/music-concert.svg`, THEMES.music, STOCK["music-concert"], "Music concert");
write(`${BASE}/culture/cinema.svg`, THEMES.cinema, STOCK["cinema-screen"], "Cinema");
write(`${BASE}/culture/books.svg`, THEMES.literature, STOCK["literature-books"], "Literature");
write(`${BASE}/culture/art-exhibition.svg`, THEMES.art, STOCK["art-exhibition"], "Art exhibition");
write(`${BASE}/media/newsroom.svg`, THEMES.media, STOCK["media-newsroom"], "Newsroom");
write(`${BASE}/sport/football.svg`, THEMES.football, STOCK["football-match"], "Football match");
write(`${BASE}/sport/athletics.svg`, THEMES.athletics, STOCK["athletics-competition"], "Athletics");

console.log("\nDone. All premium editorial stock images generated.");
