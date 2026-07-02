type SectionHeaderProps = {
  title: string;
  action?: string;
};

export function SectionHeader({ title, action }: SectionHeaderProps) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-xl font-semibold tracking-normal text-neutral-950 sm:text-2xl">{title}</h2>
      {action ? <span className="text-sm font-medium text-neutral-600">{action}</span> : null}
    </div>
  );
}
