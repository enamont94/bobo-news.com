import Image from "next/image";

type SiteLogoProps = {
  variant?: "header" | "footer" | "admin";
  href?: string;
};

export function SiteLogo({ variant = "header", href }: SiteLogoProps) {
  const sizeConfig = {
    header: {
      width: 76,
      height: 80,
      className: "h-14 w-auto sm:h-16",
    },
    footer: {
      width: 70,
      height: 74,
      className: "h-16 w-auto grayscale",
    },
    admin: {
      width: 56,
      height: 60,
      className: "h-10 w-auto",
    },
  };

  const config = sizeConfig[variant];
  const src = "/logo.svg";
  const alt = "Bobo News";

  const image = (
    <Image
      src={src}
      alt={alt}
      width={config.width}
      height={config.height}
      priority={variant === "header"}
      className={config.className}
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
