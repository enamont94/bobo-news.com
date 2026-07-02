type StatCardProps = {
  label: string;
  value: number | string;
  detail?: string;
};

export function StatCard({ label, value, detail }: StatCardProps) {
  return (
    <article className="border border-neutral-200 bg-white p-5">
      <p className="text-sm font-medium text-neutral-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-neutral-950">{value}</p>
      {detail ? <p className="mt-2 text-sm text-neutral-600">{detail}</p> : null}
    </article>
  );
}
