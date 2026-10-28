export function StockBadge({ inStock }: { inStock: boolean }) {
  return inStock ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-success-600">
      <span className="h-1.5 w-1.5 rounded-full bg-success-600" aria-hidden />
      En stock
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-ink-500">
      <span className="h-1.5 w-1.5 rounded-full bg-ink-400" aria-hidden />
      Sur commande
    </span>
  );
}
