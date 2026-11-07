import Link from "next/link";

type Props = {
  page: number;
  totalPages: number;
  params: Record<string, string | undefined>;
};

export function Pagination({ page, totalPages, params }: Props) {
  if (totalPages <= 1) return null;

  const hrefFor = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    if (target > 1) query.set("page", String(target));
    const qs = query.toString();
    return qs ? `/catalogue?${qs}` : "/catalogue";
  };

  return (
    <nav className="mt-8 flex flex-wrap justify-center gap-1.5 sm:mt-10" aria-label="Pagination">
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
        <Link
          key={n}
          href={hrefFor(n)}
          aria-current={n === page ? "page" : undefined}
          className={`flex h-11 min-w-11 items-center justify-center rounded-lg px-3 text-sm font-medium ${
            n === page ? "bg-ink-950 text-white" : "border border-ink-200 bg-white text-ink-700 hover:border-ink-950"
          }`}
        >
          {n}
        </Link>
      ))}
    </nav>
  );
}
