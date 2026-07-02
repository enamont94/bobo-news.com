type AdminHeaderProps = {
  title: string;
  description?: string;
  action?: React.ReactNode;
};

export function AdminHeader({ title, description, action }: AdminHeaderProps) {
  return (
    <header className="mb-8 flex flex-col gap-4 border-b border-neutral-200 pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="text-sm font-semibold uppercase text-neutral-500">Back-office MVP</p>
        <h1 className="mt-2 text-3xl font-semibold text-neutral-950">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-600">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
