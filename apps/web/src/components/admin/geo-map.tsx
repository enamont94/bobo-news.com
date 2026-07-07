"use client";

import { useEffect, useRef, useState } from "react";
import { resolveCoords } from "@/lib/geo-coords";

export type GeoPoint = {
  country?: string | null;
  region?: string | null;
  city?: string | null;
  sessions?: number | null;
  pageViews?: number | null;
  activeUsers?: number | null;
};

type ComputedMarker = {
  x: number;
  y: number;
  label: string;
  sessions: number;
  pageViews: number;
  activeUsers: number;
  isActive: boolean;
};

// --- Mercator projection ---
// Converts lat/lon to SVG x/y percentage (0-100)
function mercatorX(lon: number): number {
  return ((lon + 180) / 360) * 100;
}

function mercatorY(lat: number): number {
  const phi = (lat * Math.PI) / 180;
  const y = Math.log(Math.tan(Math.PI / 4 + phi / 2));
  // Clip to reasonable world bounds (~85° lat)
  const maxY = Math.log(Math.tan(Math.PI / 4 + (85 * Math.PI) / 180 / 2));
  const normalized = (maxY - y) / (2 * maxY);
  return Math.max(0, Math.min(100, normalized * 100));
}

function buildMarkers(points: GeoPoint[]): ComputedMarker[] {
  const grouped: Record<string, ComputedMarker> = {};

  for (const p of points) {
    const coords = resolveCoords({ city: p.city, region: p.region, country: p.country });
    if (!coords) continue;

    const key = `${coords.lat.toFixed(2)},${coords.lon.toFixed(2)}`;
    const label = [p.city, p.region, p.country].filter(Boolean).join(" — ") || "Zone inconnue";
    const sessions = Number(p.sessions ?? 0);
    const pageViews = Number(p.pageViews ?? 0);
    const activeUsers = Number(p.activeUsers ?? 0);

    if (grouped[key]) {
      grouped[key].sessions += sessions;
      grouped[key].pageViews += pageViews;
      grouped[key].activeUsers += activeUsers;
      grouped[key].isActive = grouped[key].isActive || activeUsers > 0;
    } else {
      grouped[key] = {
        x: mercatorX(coords.lon),
        y: mercatorY(coords.lat),
        label,
        sessions,
        pageViews,
        activeUsers,
        isActive: activeUsers > 0,
      };
    }
  }

  return Object.values(grouped);
}

function markerRadius(sessions: number): number {
  if (sessions <= 1) return 5;
  if (sessions <= 5) return 7;
  if (sessions <= 20) return 9;
  if (sessions <= 100) return 11;
  return 13;
}

export function GeoMap({ points }: { points: GeoPoint[] }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    marker: ComputedMarker;
  } | null>(null);
  const [viewBox, setViewBox] = useState({ width: 800, height: 400 });

  useEffect(() => {
    const update = () => {
      if (svgRef.current) {
        const rect = svgRef.current.getBoundingClientRect();
        setViewBox({ width: rect.width || 800, height: rect.height || 400 });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    if (svgRef.current) ro.observe(svgRef.current);
    return () => ro.disconnect();
  }, []);

  const markers = buildMarkers(points);
  const hasData = markers.length > 0;

  const activeCount = markers.filter((m) => m.isActive).length;
  const totalSessions = markers.reduce((s, m) => s + m.sessions, 0);
  const detectedZones = markers.filter((m) => !m.isActive).length;

  return (
    <div className="flex flex-col gap-3">
      {/* Compteurs */}
      <div className="flex flex-wrap gap-3 text-xs">
        <div className="flex items-center gap-1.5 rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
          <span className="font-medium text-neutral-700">
            <span className="font-bold text-neutral-950">{activeCount}</span> zone{activeCount !== 1 ? "s" : ""} active{activeCount !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-rose-200" />
          <span className="font-medium text-neutral-700">
            <span className="font-bold text-neutral-950">{detectedZones}</span> zone{detectedZones !== 1 ? "s" : ""} détectée{detectedZones !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
          <span className="font-medium text-neutral-700">
            <span className="font-bold text-neutral-950">{totalSessions}</span> session{totalSessions !== 1 ? "s" : ""} totale{totalSessions !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {/* Légende */}
      <div className="flex flex-wrap gap-4 text-xs text-neutral-500">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-emerald-500 opacity-90" />
          Connecté actuellement
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-rose-500 opacity-90" />
          Visiteurs détectés
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-4 w-4 rounded-full border border-neutral-300 bg-neutral-200" style={{ fontSize: 9, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>2</span>
          Cluster (plusieurs zones)
        </span>
      </div>

      {/* Carte SVG */}
      <div className="relative overflow-hidden rounded border border-neutral-200 bg-[#e8f4f8]" style={{ minHeight: 300 }}>
        {!hasData && (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="rounded border border-dashed border-neutral-300 bg-white/80 px-4 py-3 text-sm text-neutral-500">
              Pas encore assez de données géographiques.
            </p>
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox="0 0 100 50"
          preserveAspectRatio="xMidYMid meet"
          className="w-full"
          style={{ display: "block", height: "auto", aspectRatio: "2/1" }}
          onMouseLeave={() => setTooltip(null)}
        >
          {/* Fond océan */}
          <rect x="0" y="0" width="100" height="50" fill="#dceef7" />

          {/* Continents stylisés (SVG paths simplifiés - approximatifs) */}
          {/* Europe + Afrique + Asie */}
          <path
            d="M 48 8 L 52 7 L 55 8 L 58 9 L 62 10 L 65 11 L 68 13 L 70 15 L 72 18 L 73 22 L 72 26 L 70 28 L 68 30 L 66 32 L 64 34 L 62 36 L 60 38 L 58 40 L 56 42 L 54 44 L 52 46 L 50 48 L 49 44 L 48 40 L 47 36 L 46 32 L 45 28 L 45 24 L 46 20 L 47 16 L 48 12 Z"
            fill="#c8d8a8"
            stroke="#b0c090"
            strokeWidth="0.2"
            opacity="0.8"
          />
          {/* Afrique */}
          <path
            d="M 50 22 L 55 21 L 58 22 L 60 25 L 61 29 L 60 33 L 58 37 L 55 40 L 52 42 L 50 43 L 48 42 L 46 40 L 44 37 L 43 33 L 43 29 L 45 25 L 48 22 Z"
            fill="#d4c898"
            stroke="#bab080"
            strokeWidth="0.2"
            opacity="0.8"
          />
          {/* Europe */}
          <path
            d="M 44 8 L 48 7 L 52 7 L 55 8 L 57 9 L 58 11 L 56 13 L 54 14 L 52 15 L 50 16 L 49 18 L 47 18 L 45 17 L 43 15 L 43 12 L 44 10 Z"
            fill="#c8d4b0"
            stroke="#a8b890"
            strokeWidth="0.2"
            opacity="0.9"
          />
          {/* Amérique du Nord */}
          <path
            d="M 10 7 L 15 7 L 20 8 L 24 10 L 27 12 L 28 15 L 27 18 L 25 20 L 22 22 L 20 24 L 18 26 L 17 29 L 16 32 L 15 34 L 14 32 L 13 28 L 12 24 L 11 20 L 10 16 L 9 12 L 9 8 Z"
            fill="#c8d4b0"
            stroke="#a8b890"
            strokeWidth="0.2"
            opacity="0.8"
          />
          {/* Amérique du Sud */}
          <path
            d="M 22 30 L 25 30 L 28 32 L 30 35 L 30 39 L 28 43 L 26 46 L 24 47 L 22 46 L 20 43 L 19 39 L 19 35 L 20 32 Z"
            fill="#c8d0a0"
            stroke="#a8b080"
            strokeWidth="0.2"
            opacity="0.8"
          />
          {/* Asie */}
          <path
            d="M 58 8 L 65 7 L 72 8 L 78 9 L 83 11 L 87 13 L 90 16 L 91 20 L 90 24 L 88 27 L 85 28 L 80 27 L 75 26 L 70 25 L 66 24 L 62 22 L 59 19 L 58 15 L 58 12 Z"
            fill="#c8d4b0"
            stroke="#a8b890"
            strokeWidth="0.2"
            opacity="0.8"
          />
          {/* Australie */}
          <path
            d="M 78 32 L 83 31 L 87 32 L 89 35 L 88 38 L 86 40 L 83 41 L 79 40 L 77 38 L 77 35 Z"
            fill="#d4c898"
            stroke="#bab080"
            strokeWidth="0.2"
            opacity="0.8"
          />

          {/* Markers */}
          {markers.map((marker, i) => {
            const r = markerRadius(marker.sessions);
            const color = marker.isActive ? "#22c55e" : "#f43f5e";
            const ringColor = marker.isActive ? "#bbf7d0" : "#fecdd3";
            const textColor = marker.sessions > 9 ? "#fff" : (marker.isActive ? "#166534" : "#9f1239");
            return (
              <g
                key={i}
                style={{ cursor: "pointer" }}
                onMouseEnter={(e) => {
                  const svg = svgRef.current;
                  if (!svg) return;
                  const rect = svg.getBoundingClientRect();
                  const svgX = (marker.x / 100) * rect.width;
                  const svgY = (marker.y / 100) * rect.height;
                  setTooltip({ x: svgX, y: svgY, marker });
                }}
                onMouseLeave={() => setTooltip(null)}
              >
                {/* Ring (halo) */}
                <circle
                  cx={`${marker.x}%`}
                  cy={`${marker.y}%`}
                  r={`${r + 1.5}%`}
                  fill={ringColor}
                  opacity="0.5"
                  style={{ transform: "none" }}
                />
                {/* Main dot */}
                <circle
                  cx={`${marker.x}%`}
                  cy={`${marker.y}%`}
                  r={`${r * 0.45}%`}
                  fill={color}
                  opacity="0.9"
                />
                {/* Cluster count */}
                {marker.sessions > 1 && (
                  <text
                    x={`${marker.x}%`}
                    y={`${marker.y}%`}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="1.2%"
                    fontWeight="bold"
                    fill={textColor}
                    style={{ pointerEvents: "none", userSelect: "none" }}
                  >
                    {marker.sessions > 99 ? "99+" : marker.sessions}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Tooltip */}
        {tooltip && (
          <TooltipPanel
            x={tooltip.x}
            y={tooltip.y}
            marker={tooltip.marker}
            containerRef={svgRef}
          />
        )}
      </div>
    </div>
  );
}

function TooltipPanel({
  x,
  y,
  marker,
  containerRef,
}: {
  x: number;
  y: number;
  marker: ComputedMarker;
  containerRef: React.RefObject<SVGSVGElement | null>;
}) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x + 12, top: y - 12 });

  useEffect(() => {
    if (!tooltipRef.current || !containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();
    const tooltipRect = tooltipRef.current.getBoundingClientRect();
    let left = x + 12;
    let top = y - 12;
    if (left + tooltipRect.width > containerRect.width) {
      left = x - tooltipRect.width - 12;
    }
    if (top + tooltipRect.height > containerRect.height) {
      top = y - tooltipRect.height - 4;
    }
    if (top < 4) top = 4;
    setPos({ left, top });
  }, [x, y, containerRef]);

  return (
    <div
      ref={tooltipRef}
      className="pointer-events-none absolute z-10 min-w-[170px] rounded border border-neutral-200 bg-white shadow-lg"
      style={{ left: pos.left, top: pos.top }}
    >
      <div
        className="px-3 py-1.5 text-xs font-semibold text-white"
        style={{ backgroundColor: marker.isActive ? "#16a34a" : "#e11d48" }}
      >
        {marker.isActive ? "🟢 Connecté actuellement" : "🔴 Présence détectée"}
      </div>
      <div className="divide-y divide-neutral-100 px-3 py-2 text-xs">
        <p className="pb-1.5 font-medium text-neutral-900">{marker.label}</p>
        <div className="space-y-0.5 pt-1.5 text-neutral-600">
          <p><span className="font-medium">Sessions :</span> {marker.sessions}</p>
          <p><span className="font-medium">Vues :</span> {marker.pageViews}</p>
          {marker.activeUsers > 0 && (
            <p><span className="font-medium text-emerald-700">Actifs :</span> {marker.activeUsers}</p>
          )}
        </div>
      </div>
    </div>
  );
}
