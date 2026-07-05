import Image from "next/image";

type SiteLogoProps = {
  variant?: "header" | "footer" | "admin";
};

export function SiteLogo({ variant = "header" }: SiteLogoProps) {
  const sizeConfig = {
    header: {
      width: 64,
      height: 64,
      className: "h-12 w-auto object-contain",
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

  return (
    <Image
      src={src}
      alt={alt}
      width={config.width}
      height={config.height}
      priority={variant === "header"}
      className={config.className}
    />
  );
}
