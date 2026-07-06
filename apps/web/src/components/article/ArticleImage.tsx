"use client";

import { cn } from "@/lib/utils";
import Image from "next/image";
import { useState, useEffect } from "react";

interface ArticleImageProps {
  src?: string;
  alt?: string;
  category?: string;
  ratio?: "hero" | "card" | "inline" | "related" | "timeline";
  priority?: boolean;
  className?: string;
  useCategoryFallback?: boolean;
  onError?: () => void;
}

function getCategoryFallback(category: string | undefined) {
  const fallbacks: Record<string, { imageUrl: string; alt: string; accent: string; className: string; label: string }> = {
    france: {
      imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 720'%3E%3Crect width='1200' height='720' fill='%23eff6ff'/%3E%3Crect x='120' y='390' width='120' height='190' rx='12' fill='%23dbeafe' stroke='%231d4ed8' stroke-width='2'/%3E%3Crect x='270' y='330' width='160' height='250' rx='14' fill='%23bfdbfe' stroke='%231d4ed8' stroke-width='2'/%3E%3Crect x='460' y='285' width='200' height='295' rx='16' fill='%2393c5fd' stroke='%231d4ed8' stroke-width='2'/%3E%3Crect x='700' y='360' width='150' height='220' rx='14' fill='%23bfdbfe' stroke='%231d4ed8' stroke-width='2'/%3E%3Crect x='890' y='250' width='180' height='330' rx='18' fill='%23dbeafe' stroke='%231d4ed8' stroke-width='2'/%3E%3Ccircle cx='564' cy='145' r='34' fill='%231d4ed8' stroke='%23fff' stroke-width='2'/%3E%3C/svg%3E",
      alt: "Illustration éditoriale de la rubrique France",
      accent: "bg-blue-900",
      className: "from-slate-100 via-white to-blue-100",
      label: "France",
    },
    international: {
      imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 720'%3E%3Crect width='1200' height='720' fill='%23ecfeff'/%3E%3Ccircle cx='600' cy='360' r='205' fill='%23ffffff' fill-opacity='0.74'/%3E%3Ccircle cx='600' cy='360' r='205' stroke='%230f766e' stroke-width='16' fill='none'/%3E%3Cellipse cx='600' cy='360' rx='205' ry='82' stroke='%230f766e' stroke-width='12' fill='none' opacity='0.7'/%3E%3Cellipse cx='600' cy='360' rx='108' ry='205' stroke='%230f766e' stroke-width='12' fill='none' opacity='0.7'/%3E%3Cpath d='M395 360h410M450 250c95 58 205 58 300 0M450 470c95-58 205-58 300 0' stroke='%23014b47' stroke-width='12' stroke-linecap='round'/%3E%3Ccircle cx='965' cy='178' r='58' fill='%2399f6e4'/%3E%3C/svg%3E",
      alt: "Illustration éditoriale de la rubrique International",
      accent: "bg-emerald-700",
      className: "from-cyan-50 via-white to-emerald-100",
      label: "International",
    },
    tech: {
      imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 720'%3E%3Crect width='1200' height='720' fill='%23f5f3ff'/%3E%3Crect x='260' y='170' width='680' height='380' rx='34' fill='%23ffffff' fill-opacity='0.82' stroke='%236d28d9' stroke-width='12'/%3E%3Crect x='455' y='255' width='290' height='210' rx='24' fill='%23e0e7ff' stroke='%236d28d9' stroke-width='10'/%3E%3Cpath d='M455 295H340v-68M455 425H340v68M745 295h115v-68M745 425h115v68M525 255v-80M675 255v-80M525 465v80M675 465v80' stroke='%2338bdf8' stroke-width='16' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='340' cy='227' r='24' fill='%236d28d9'/%3E%3Ccircle cx='340' cy='493' r='24' fill='%236d28d9'/%3E%3Ccircle cx='860' cy='227' r='24' fill='%236d28d9'/%3E%3Ccircle cx='860' cy='493' r='24' fill='%236d28d9'/%3E%3C/svg%3E",
      alt: "Illustration éditoriale de la rubrique Tech",
      accent: "bg-violet-700",
      className: "from-neutral-100 via-sky-50 to-violet-100",
      label: "Tech",
    },
    sport: {
      imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 720'%3E%3Crect x='170' y='180' width='860' height='360' rx='32' fill='%23dcfce7' stroke='%23166534' stroke-width='12'/%3E%3Crect x='230' y='240' width='740' height='240' rx='22' fill='%23bbf7d0'/%3E%3Ccircle cx='600' cy='360' r='86' fill='none' stroke='%23166534' stroke-width='12'/%3E%3Cpath d='M600 180v360M170 360h860M230 240h180v240H230zM790 240h180v240H790z' stroke='%23166534' stroke-width='12' fill='none'/%3E%3Ccircle cx='920' cy='215' r='42' fill='%23166534' fill-opacity='0.14'/%3E%3C/svg%3E",
      alt: "Illustration éditoriale de la rubrique Sport",
      accent: "bg-emerald-800",
      className: "from-lime-50 via-white to-emerald-100",
      label: "Sport",
    },
    politique: {
      imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 720'%3E%3Cpath d='M260 260 600 150 940 260Z' fill='%23fed7aa' stroke='%23991b1b' stroke-width='12' stroke-linejoin='round'/%3E%3Crect x='300' y='260' width='70' height='250' rx='18' fill='%23ffffff' stroke='%23991b1b' stroke-width='10'/%3E%3Crect x='435' y='260' width='70' height='250' rx='18' fill='%23ffffff' stroke='%23991b1b' stroke-width='10'/%3E%3Crect x='570' y='260' width='70' height='250' rx='18' fill='%23ffffff' stroke='%23991b1b' stroke-width='10'/%3E%3Crect x='705' y='260' width='70' height='250' rx='18' fill='%23ffffff' stroke='%23991b1b' stroke-width='10'/%3E%3Crect x='840' y='260' width='70' height='250' rx='18' fill='%23ffffff' stroke='%23991b1b' stroke-width='10'/%3E%3Crect x='250' y='510' width='700' height='38' rx='12' fill='%23991b1b' fill-opacity='0.15'/%3E%3C/svg%3E",
      alt: "Illustration éditoriale de la rubrique Politique",
      accent: "bg-red-800",
      className: "from-stone-100 via-white to-red-100",
      label: "Politique",
    },
    science: {
      imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 720'%3E%3Ccircle cx='570' cy='360' r='118' fill='%23c4b5fd'/%3E%3Cellipse cx='570' cy='360' rx='230' ry='88' fill='none' stroke='%233730a3' stroke-width='14'/%3E%3Cellipse cx='570' cy='360' rx='166' ry='58' fill='none' stroke='%2367e8f9' stroke-width='10'/%3E%3Ccircle cx='795' cy='360' r='28' fill='%233730a3'/%3E%3Ccircle cx='360' cy='240' r='18' fill='%2367e8f9'/%3E%3Ccircle cx='862' cy='226' r='10' fill='%233730a3'/%3E%3Ccircle cx='262' cy='470' r='10' fill='%233730a3'/%3E%3C/svg%3E",
      alt: "Illustration éditoriale de la rubrique Science",
      accent: "bg-indigo-800",
      className: "from-indigo-50 via-white to-cyan-100",
      label: "Science",
    },
    culture: {
      imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 720'%3E%3Cpath d='M180 180h170v360H180c35-58 35-302 0-360ZM1020 180H850v360h170c-35-58-35-302 0-360Z' fill='%23fecdd3'/%3E%3Crect x='395' y='205' width='410' height='310' rx='28' fill='%23ffffff' fill-opacity='0.86' stroke='%23b45309' stroke-width='12'/%3E%3Crect x='448' y='250' width='74' height='220' rx='14' fill='%23fef3c7'/%3E%3Crect x='554' y='250' width='74' height='220' rx='14' fill='%23fde68a'/%3E%3Crect x='660' y='250' width='74' height='220' rx='14' fill='%23fef3c7'/%3E%3Ccircle cx='600' cy='360' r='46' fill='%23f59e0b' fill-opacity='0.2'/%3E%3C/svg%3E",
      alt: "Illustration éditoriale de la rubrique Culture",
      accent: "bg-amber-700",
      className: "from-rose-50 via-white to-amber-100",
      label: "Culture",
    },
  };

  return fallbacks[category || "france"] || fallbacks["france"];
}

export function ArticleImage({
  src,
  alt,
  category = "france",
  ratio = "hero",
  priority = false,
  className = "",
  useCategoryFallback = true,
  onError,
}: ArticleImageProps) {
  const [imageSrc, setImageSrc] = useState(src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setImageSrc(src);
    setHasError(false);
  }, [src]);

  const getRatioClasses = () => {
    switch (ratio) {
      case "hero":
        return "aspect-[16/9] w-full overflow-hidden";
      case "card":
        return "aspect-[16/9] w-full min-h-0";
      case "inline":
        return "aspect-square w-full";
      case "related":
        return "aspect-[4/3] w-full";
      case "timeline":
        return "aspect-square w-20 h-20 flex-shrink-0";
      default:
        return "aspect-[16/9] w-full";
    }
  };

  const getImageClasses = () => {
    switch (ratio) {
      case "hero":
        return "h-full w-full object-cover";
      case "card":
        return "h-full w-full object-cover";
      case "inline":
        return "h-full w-full object-cover rounded-lg";
      case "related":
        return "h-full w-full object-cover rounded-md";
      case "timeline":
        return "h-full w-full object-cover rounded-lg";
      default:
        return "h-full w-full object-cover";
    }
  };

  const categoryFallback = getCategoryFallback(category);

  if (!imageSrc || hasError) {
    return (
      <div
        className={cn(
          "relative flex items-center justify-center bg-gradient-to-br",
          categoryFallback.className,
          getRatioClasses(),
          className,
        )}
        style={{ backgroundImage: `url("${categoryFallback.imageUrl}")` }}
        role="img"
        aria-label={alt || categoryFallback.alt}
      >
        <div className="relative z-10 flex h-full w-full flex-col justify-end p-3 sm:p-4">
          <span className="inline-flex items-center rounded-md bg-white/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-900 shadow-sm">
            {categoryFallback.label}
          </span>
        </div>
        <div className="absolute inset-x-0 top-0 h-px bg-white/80" />
        <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full border border-white/70 bg-white/30" />
        <div className="absolute -bottom-10 left-6 h-32 w-32 rounded-full border border-white/70 bg-white/25" />
        <div className={cn("absolute bottom-0 left-0 h-1.5 w-full", categoryFallback.accent)} />
      </div>
    );
  }

  return (
    <div className={cn("relative", getRatioClasses(), className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageSrc}
        alt={alt || "Article image"}
        className={cn("absolute inset-0", getImageClasses())}
        onError={() => {
          setHasError(true);
          onError?.();
        }}
      />
      {ratio !== "timeline" && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" aria-hidden="true" />
      )}
    </div>
  );
}
