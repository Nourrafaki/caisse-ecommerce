/** Convertit un prix décimal ("6900.50") en centimes entiers, sans erreur d'arrondi flottant. */
export function toCents(price: string): number {
  const [whole, fraction = ""] = price.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0").slice(0, 2));
}

/**
 * Formate un montant en dirhams : "6 900,00 MAD".
 * Formatage manuel (et non Intl) pour obtenir exactement le même texte
 * côté serveur et navigateur, et éviter les erreurs d'hydratation.
 */
export function formatMAD(value: string | number): string {
  const cents = typeof value === "number" ? Math.round(value) : toCents(value);
  const whole = Math.floor(cents / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const fraction = String(cents % 100).padStart(2, "0");
  return `${whole},${fraction} MAD`;
}

export const FREE_SHIPPING_THRESHOLD_CENTS = 200_000; // 2 000 MAD, identique au backend
export const SHIPPING_COST_CENTS = 5_000;
