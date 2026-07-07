"use client";

import { useMemo } from "react";
import { Map, MapMarker, MarkerContent, MarkerTooltip, MapControls } from "@/components/ui/map";
import { resolveCoords } from "@/lib/geo-coords";
import { AnimatedCounter } from "@/components/admin/animated-counter";

export type GeoPoint = {
  country?: string | null;
  region?: string | null;
  city?: string | null;
  sessions?: number | null;
  pageViews?: number | null;
  activeUsers?: number | null;
};

type MarkerData = {
  longitude: number;
  latitude: number;
  label: string;
  sessions: number;
  pageViews: number;
  activeUsers: number;
  isActive: boolean;
};

function buildMarkers(points: GeoPoint[]): MarkerData[] {
  const grouped: Record<string, MarkerData> = {};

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
        longitude: coords.lon,
        latitude: coords.lat,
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

function markerSize(sessions: number): number {
  if (sessions <= 1) return 8;
  if (sessions <= 5) return 12;
  if (sessions <= 20) return 16;
  if (sessions <= 100) return 22;
  return 28;
}

export function GeoMap({ points }: { points: GeoPoint[] }) {
  const markers = useMemo(() => buildMarkers(points), [points]);
  const hasData = markers.length > 0;

  const activeCount = markers.filter((m) => m.isActive).length;
  const totalSessions = markers.reduce((s, m) => s + m.sessions, 0);
  const detectedZones = markers.filter((m) => !m.isActive).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3 text-xs">
        <div className="flex items-center gap-1.5 rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
          <span className="font-medium text-neutral-700">
            <span className="font-bold text-neutral-950">
              <AnimatedCounter value={activeCount} />
            </span>{" "}
            zone{activeCount !== 1 ? "s" : ""} active{activeCount !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-rose-200" />
          <span className="font-medium text-neutral-700">
            <span className="font-bold text-neutral-950">
              <AnimatedCounter value={detectedZones} delay={200} />
            </span>{" "}
            zone{detectedZones !== 1 ? "s" : ""} détectée{detectedZones !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
          <span className="font-medium text-neutral-700">
            <span className="font-bold text-neutral-950">
              <AnimatedCounter value={totalSessions} delay={400} />
            </span>{" "}
            session{totalSessions !== 1 ? "s" : ""} totale{totalSessions !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-neutral-500">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-emerald-500 opacity-90" />
          Connecté actuellement
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-rose-500 opacity-90" />
          Visiteurs détectés
        </span>
      </div>

      <div className="relative min-h-[420px] overflow-hidden rounded border border-neutral-200">
        {!hasData && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#e8f4f8]">
            <p className="rounded border border-dashed border-neutral-300 bg-white/80 px-4 py-3 text-sm text-neutral-500">
              Pas encore assez de données géographiques.
            </p>
          </div>
        )}

        {hasData && (
          <Map className="h-[420px] w-full" center={[20, 20]} zoom={1.5} scrollZoom={false}>
            <MapControls showZoom showCompass={false} showLocate={false} showFullscreen={false} />

            {markers.map((marker, i) => {
              const size = markerSize(marker.sessions);
              const color = marker.isActive ? "#22c55e" : "#f43f5e";
              const ringColor = marker.isActive ? "#bbf7d0" : "#fecdd3";

              return (
                <MapMarker
                  key={i}
                  longitude={marker.longitude}
                  latitude={marker.latitude}
                >
                  <MarkerContent>
                    <div className="relative flex items-center justify-center">
                      <div
                        className="absolute rounded-full opacity-50"
                        style={{
                          width: size + 6,
                          height: size + 6,
                          backgroundColor: ringColor,
                        }}
                      />
                      <div
                        className="flex items-center justify-center rounded-full text-[10px] font-bold text-white"
                        style={{
                          width: size,
                          height: size,
                          backgroundColor: color,
                          opacity: 0.9,
                        }}
                      >
                        {marker.sessions > 1
                          ? marker.sessions > 99
                            ? "99+"
                            : marker.sessions
                          : ""}
                      </div>
                    </div>
                  </MarkerContent>
                  <MarkerTooltip>
                    <div className="min-w-[170px]">
                      <div
                        className="-mx-2 -mt-1 mb-1.5 px-3 py-1.5 text-xs font-semibold text-white"
                        style={{
                          backgroundColor: marker.isActive ? "#16a34a" : "#e11d48",
                        }}
                      >
                        {marker.isActive
                          ? "Connecté actuellement"
                          : "Présence détectée"}
                      </div>
                      <p className="pb-1 font-medium text-white">{marker.label}</p>
                      <div className="space-y-0.5 text-[11px] text-white/80">
                        <p>
                          <span className="font-medium">Sessions :</span>{" "}
                          {marker.sessions}
                        </p>
                        <p>
                          <span className="font-medium">Vues :</span>{" "}
                          {marker.pageViews}
                        </p>
                        {marker.activeUsers > 0 && (
                          <p>
                            <span className="font-medium text-emerald-300">
                              Actifs :
                            </span>{" "}
                            {marker.activeUsers}
                          </p>
                        )}
                      </div>
                    </div>
                  </MarkerTooltip>
                </MapMarker>
              );
            })}
          </Map>
        )}
      </div>
    </div>
  );
}
