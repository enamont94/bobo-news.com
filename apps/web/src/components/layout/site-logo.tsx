import Image from "next/image";

type SiteLogoVariant = "header" | "footer" | "admin";
type SiteLogoSize = "sm" | "md" | "lg";

type SiteLogoProps = {
  variant?: SiteLogoVariant;
  size?: SiteLogoSize;
  href?: string;
  className?: string;
};

// Tailles contrôlées (jamais la taille native du SVG), avec object-contain.
// Header : logo mis en avant (52 → 76 px selon l'écran), toujours borné ; footer plus discret.
const sizeClassByVariant: Record<SiteLogoVariant, Record<SiteLogoSize, string>> = {
  // Hauteurs bornées en dur (max-h) : le logo ne peut jamais devenir géant,
  // quelles que soient les règles globales (img { height:auto }).
  header: {
    sm: "h-10 max-h-12 w-auto object-contain",
    md: "h-[52px] max-h-[76px] w-auto object-contain sm:h-16 lg:h-[76px]",
    lg: "h-16 max-h-24 w-auto object-contain sm:h-20 lg:h-24",
  },
  footer: {
    sm: "h-9 max-h-10 w-auto object-contain grayscale",
    md: "h-12 max-h-14 w-auto object-contain grayscale",
    lg: "h-12 max-h-[56px] w-auto object-contain grayscale",
  },
  admin: {
    sm: "h-8 w-auto object-contain",
    md: "h-9 w-auto object-contain",
    lg: "h-10 w-auto object-contain",
  },
};

const defaultSizeByVariant: Record<SiteLogoVariant, SiteLogoSize> = {
  header: "md",
  footer: "md",
  admin: "md",
};

export function SiteLogo({ variant = "header", size, href, className }: SiteLogoProps) {
  const resolvedSize = size ?? defaultSizeByVariant[variant];
  const sizeClass = sizeClassByVariant[variant][resolvedSize];

  const image = (
    <Image
      src="/logo-mark.png"
      alt="Bobo News"
      width={363}
      height={400}
      sizes="(min-width: 1024px) 70px, (min-width: 640px) 60px, 48px"
      priority={variant === "header"}
      className={[sizeClass, className].filter(Boolean).join(" ")}
    />
  );

  if (href) {
    return (
      <a href={href} aria-label="Accueil Bobo News" className="inline-flex transition-transform duration-200 hover:scale-[1.03]">
        {image}
      </a>
    );
  }

  return image;
}
