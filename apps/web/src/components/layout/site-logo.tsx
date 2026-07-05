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
      className: "h-16 w-auto",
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

  const logoElement = (
    <Image
      src={src}
      alt={alt}
      width={config.width}
      height={config.height}
      priority={variant === "header"}
      className={config.className}
    />
  );

  const content = variant === "header" ? (
    <div className="flex justify-center">
      {logoElement}
    </div>
  ) : logoElement;

  if (href) {
    return (
      <a href={href} aria-label="Accueil Bobo News">
        {content}
      </a>
    );
  }

  return content;
}
