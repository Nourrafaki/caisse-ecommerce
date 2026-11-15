type Props = {
  title: string;
  description?: string;
  children?: React.ReactNode;
};

export function PageHeader({ title, description, children }: Props) {
  return (
    <div className="relative isolate overflow-hidden bg-linear-to-br from-ink-950 via-ink-900 to-ink-950 text-white">
      <div aria-hidden className="absolute -right-24 -top-32 -z-10 h-80 w-80 rounded-full bg-primary-600/35 blur-3xl" />
      <div aria-hidden className="absolute bottom-0 left-0 h-1 w-full bg-linear-to-r from-primary-600 via-primary-500 to-transparent" />
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-12">
        <h1 className="text-2xl font-extrabold tracking-tight min-[390px]:text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-white/80 sm:mt-3 sm:text-base">{description}</p>}
        {children}
      </div>
    </div>
  );
}
