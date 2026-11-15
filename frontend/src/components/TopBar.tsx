import { Banknote, FileText, Truck } from "lucide-react";

const ITEMS = [
  { Icon: Truck, text: "Livraison gratuite partout au Maroc" },
  { Icon: Banknote, text: "Paiement à la livraison" },
  { Icon: FileText, text: "Devis gratuit sous 24 h" },
];

/** Bandeau rouge des engagements, au-dessus de l'en-tête. Sur mobile, seul le premier est affiché. */
export function TopBar() {
  return (
    <div className="bg-linear-to-r from-primary-700 via-primary-600 to-primary-700 text-white">
      <ul className="mx-auto flex h-9 max-w-7xl items-center justify-center gap-8 px-4 text-xs font-semibold sm:text-[13px]">
        {ITEMS.map(({ Icon, text }, i) => (
          <li key={text} className={`items-center gap-2 ${i === 0 ? "flex" : "hidden md:flex"}`}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}
