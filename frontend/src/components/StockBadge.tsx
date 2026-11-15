export function StockBadge({ inStock }: { inStock: boolean }) {
  return inStock ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-success-600">
      <span className="relative flex h-2 w-2" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success-600 opacity-50 motion-reduce:hidden" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-success-600" />
      </span>
      En stock
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-ink-500">
      <span className="h-1.5 w-1.5 rounded-full bg-ink-400" aria-hidden />
      Sur commande
    </span>
  );
}
