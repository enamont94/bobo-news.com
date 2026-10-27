"use client";

import { PlayCircle } from "lucide-react";
import { openTour } from "./onboarding-tour";

export function ReplayTourButton({ label = "Revoir la visite guidée", className }: { label?: string; className?: string }) {
  return (
    <button type="button" onClick={openTour} className={className ?? "inline-flex min-h-10 items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-sm font-semibold text-[#0b2f8a] hover:bg-blue-100"}>
      <PlayCircle aria-hidden="true" className="h-4 w-4" /> {label}
    </button>
  );
}
