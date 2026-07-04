"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type EditorialActionButtonProps = {
  endpoint: "/api/admin/publish" | "/api/admin/regenerate-draft" | "/api/admin/generate-draft";
  payload: Record<string, string | number>;
  idleLabel: string;
  loadingLabel: string;
  variant?: "primary" | "secondary";
  disabled?: boolean;
};

type MutationResponse = {
  ok?: boolean;
  message?: string;
  error?: string;
};

export function EditorialActionButton({
  endpoint,
  payload,
  idleLabel,
  loadingLabel,
  variant = "secondary",
  disabled = false,
}: EditorialActionButtonProps) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const className =
    variant === "primary"
      ? "border border-neutral-950 bg-neutral-950 text-white"
      : "border border-neutral-200 bg-white text-neutral-950";

  const handleClick = () => {
    setFeedback(null);

    startTransition(async () => {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        const result = (await response.json().catch(() => ({}))) as MutationResponse;

        if (!response.ok || result.ok === false) {
          setFeedback({
            kind: "error",
            message: result.error ?? "Une erreur est survenue.",
          });
          return;
        }

        setFeedback({
          kind: "success",
          message: result.message ?? "Action effectuee.",
        });

        window.setTimeout(() => {
          router.refresh();
        }, 700);
      } catch {
        setFeedback({
          kind: "error",
          message: "Impossible de contacter la route admin.",
        });
      }
    });
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || isPending}
        aria-busy={isPending}
        className={`touch-target px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      >
        {isPending ? loadingLabel : idleLabel}
      </button>
      <p
        className={`text-xs leading-5 ${feedback?.kind === "error" ? "text-red-700" : "text-emerald-700"}`}
        aria-live="polite"
      >
        {feedback?.message ?? ""}
      </p>
    </div>
  );
}
