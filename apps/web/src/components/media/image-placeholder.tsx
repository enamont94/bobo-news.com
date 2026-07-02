import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type ImagePlaceholderProps = {
  label?: string;
  className?: string;
};

export function ImagePlaceholder({ label = "Image", className }: ImagePlaceholderProps) {
  return (
    <div
      className={cn(
        "flex min-h-32 items-center justify-center border border-neutral-200 bg-gradient-to-br from-neutral-100 to-neutral-200 text-neutral-400",
        className,
      )}
      role="img"
      aria-label={label}
    >
      <ImageIcon aria-hidden="true" className="h-10 w-10" strokeWidth={1.5} />
    </div>
  );
}
