type AdminHeaderProps = {
  title: string;
  description?: string;
  action?: React.ReactNode;
};

export function AdminHeader({ title, description, action }: AdminHeaderProps) {
  return (
    <header className="mb-5 flex flex-col gap-3 border-b border-neutral-200 pb-4 sm:mb-8 sm:gap-4 sm:pb-6 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <p className="hidden text-xs font-semibold uppercase text-neutral-500 sm:block sm:text-sm">Back-office MVP</p>
        <h1 className="text-2xl font-semibold text-neutral-950 sm:mt-2 sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-sm leading-6 text-neutral-600 sm:mt-2 max-sm:line-clamp-2">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0 max-sm:[&>*]:flex max-sm:[&>*]:w-full max-sm:[&>*]:justify-center">{action}</div> : null}
    </header>
  );
}
