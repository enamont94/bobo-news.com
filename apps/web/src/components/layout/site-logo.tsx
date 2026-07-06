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
// Header : compact, borné ; footer : un peu plus grand mais jamais énorme.
const sizeClassByVariant: Record<SiteLogoVariant, Record<SiteLogoSize, string>> = {
  // Hauteurs bornées en dur (max-h) : le logo ne peut jamais devenir géant,
  // quelles que soient les règles globales (img { height:auto }).
  header: {
    sm: "h-7 max-h-9 w-auto object-contain",
    md: "h-8 max-h-9 w-auto object-contain",
    lg: "h-10 max-h-[56px] w-auto object-contain sm:h-12",
  },
  footer: {
    sm: "h-7 max-h-9 w-auto object-contain grayscale",
    md: "h-8 max-h-9 w-auto object-contain grayscale",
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
      src="/logo.svg"
      alt="Bobo News"
      width={76}
      height={80}
      priority={variant === "header"}
      className={[sizeClass, className].filter(Boolean).join(" ")}
    />
  );

  if (href) {
    return (
      <a href={href} aria-label="Accueil Bobo News">
        {image}
      </a>
    );
  }

  return image;
}
