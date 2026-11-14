import { AnimatedCounter } from "@/components/admin/animated-counter";

type StatCardProps = {
  label: string;
  value: number | string;
  detail?: string;
};

export function StatCard({ label, value, detail }: StatCardProps) {
  return (
    <article className="bn-bento min-w-0 border border-neutral-200 bg-white p-3 transition-colors duration-300 hover:border-neutral-300 sm:p-5">
      <p className="truncate text-xs font-medium text-neutral-500 sm:text-sm">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-950 sm:mt-3 sm:text-3xl">
        {typeof value === "number" ? (
          <AnimatedCounter value={value} />
        ) : (
          value
        )}
      </p>
      {detail ? <p className="mt-1 hidden text-xs text-neutral-600 sm:mt-2 sm:block sm:text-sm">{detail}</p> : null}
    </article>
  );
}
