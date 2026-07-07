"use client";

import dynamic from "next/dynamic";
import type { GeoPoint } from "@/components/admin/geo-map";

const GeoMapInner = dynamic(
  () => import("@/components/admin/geo-map").then((m) => m.GeoMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[420px] items-center justify-center rounded border border-neutral-200 bg-neutral-50">
        <span className="text-sm text-neutral-400">Chargement de la carte…</span>
      </div>
    ),
  },
);

export function GeoMapClient({ points }: { points: GeoPoint[] }) {
  return <GeoMapInner points={points} />;
}
