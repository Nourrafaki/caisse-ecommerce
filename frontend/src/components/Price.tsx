import { formatMAD } from "@/lib/format";

type PriceProps = {
  price: string;
  compareAt?: string | null;
  size?: "md" | "lg";
  /** Prix promotionnel affiché en rouge. */
  highlight?: boolean;
};

export function Price({ price, compareAt, size = "md", highlight = false }: PriceProps) {
  const color = highlight ? "text-primary-600" : "text-ink-950";
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={`whitespace-nowrap font-extrabold ${color} ${size === "lg" ? "text-3xl" : "text-base sm:text-lg"}`}>{formatMAD(price)}</span>
      {compareAt && (
        <span className="whitespace-nowrap text-xs text-ink-500 line-through sm:text-sm" aria-label={`Ancien prix ${formatMAD(compareAt)}`}>
          {formatMAD(compareAt)}
        </span>
      )}
    </div>
  );
}
