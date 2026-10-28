import { formatMAD } from "@/lib/format";

type PriceProps = {
  price: string;
  compareAt?: string | null;
  size?: "md" | "lg";
};

export function Price({ price, compareAt, size = "md" }: PriceProps) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={`whitespace-nowrap font-bold text-brand-900 ${size === "lg" ? "text-3xl" : "text-lg"}`}>{formatMAD(price)}</span>
      {compareAt && (
        <span className="whitespace-nowrap text-sm text-ink-400 line-through" aria-label={`Ancien prix ${formatMAD(compareAt)}`}>
          {formatMAD(compareAt)}
        </span>
      )}
    </div>
  );
}
