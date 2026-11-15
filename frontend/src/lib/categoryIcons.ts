import {
  Inbox,
  type LucideIcon,
  Monitor,
  Package,
  Printer,
  ScanBarcode,
  Smartphone,
  Store,
} from "lucide-react";

/**
 * Icône d'une catégorie, devinée à partir de son nom (icône de boutique sinon).
 * Ordre important : « Tiroirs-caisses » doit être reconnu avant « caisse ».
 */
const CATEGORY_ICONS: [RegExp, LucideIcon][] = [
  [/tiroir/i, Inbox],
  [/caisse/i, Monitor],
  [/terminal|terminaux|pos\b/i, Smartphone],
  [/imprimante/i, Printer],
  [/lecteur|scanner|code/i, ScanBarcode],
  [/accessoire|consommable/i, Package],
];

export const categoryIcon = (name: string): LucideIcon =>
  CATEGORY_ICONS.find(([pattern]) => pattern.test(name))?.[1] ?? Store;
