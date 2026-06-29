"use client";

import Image from "next/image";
import Link from "next/link";

const navLinks = [
  { href: "/categories/france", label: "France" },
  { href: "/categories/international", label: "International" },
  { href: "/categories/tech", label: "Tech" },
  { href: "/categories/sport", label: "Sport" },
  { href: "/categories/politique", label: "Politique" },
  { href: "/categories/science", label: "Science" },
  { href: "/categories/culture", label: "Culture" },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function SiteHeader({ variant = "default" }: { variant?: "default" | "overlay" } = {}) {
  const isOverlay = variant === "overlay";

  return (
    <header
      className={cn(
        "sticky top-0 z-[100] overflow-hidden border-b backdrop-blur-[24px]",
        isOverlay
          ? "border-white/10 bg-black/12 text-white before:absolute before:inset-0 before:bg-gradient-to-b before:from-black/55 before:via-black/20 before:to-transparent before:content-['']"
          : "border-[#E5E7EB] bg-white/82",
      )}
    >
      <div
        className={cn(
          "relative mx-auto grid items-center gap-4 px-5 md:px-8",
          isOverlay ? "h-[58px] grid-cols-[auto_minmax(0,1fr)]" : "h-[72px] grid-cols-[auto_minmax(0,1fr)]",
        )}
      >
        <Link
          className="inline-flex items-center gap-3 rounded-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
          href="/"
          aria-label="Bobo News"
        >
          <span
            className={cn(
              "relative shrink-0 overflow-hidden",
              isOverlay ? "h-7 w-[56px] bg-transparent" : "h-12 w-[84px] bg-white",
            )}
          >
            <Image src="/logo.jpeg" alt="" fill priority sizes={isOverlay ? "56px" : "84px"} className={isOverlay ? "scale-[1.08] object-contain brightness-0 invert" : "scale-[1.18] object-contain"} />
          </span>
          <span className={cn("font-semibold tracking-[-0.03em]", isOverlay ? "text-[11px] text-white" : "text-[18px] text-[#0F172A]")}>Bobo News</span>
        </Link>

        <nav className="flex min-w-0 justify-start gap-1 overflow-x-auto lg:justify-center" aria-label="Navigation principale">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "shrink-0 rounded-[14px] transition duration-200",
                isOverlay
                  ? "px-2 py-1.5 text-[8px] font-medium text-white/92 hover:bg-white/10 hover:text-white"
                  : "px-3 py-2 text-[14px] font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
