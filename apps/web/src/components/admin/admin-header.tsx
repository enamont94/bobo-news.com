type AdminHeaderProps = {
  title: string;
  description?: string;
  action?: React.ReactNode;
};

export function AdminHeader({ title, description, action }: AdminHeaderProps) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-neutral-200 pb-5 sm:mb-8 sm:pb-6 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase text-neutral-500 sm:text-sm">Back-office MVP</p>
        <h1 className="mt-1 text-2xl font-semibold text-neutral-950 sm:mt-2 sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-sm leading-6 text-neutral-600 sm:mt-2">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
