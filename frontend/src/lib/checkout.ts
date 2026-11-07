const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export const LAST_ORDER_KEY = "leader-caisse-derniere-commande";
export const CHECKOUT_KEY = "leader-caisse-cle-commande";

export type OrderLineInput = { product: string; quantity: number };

export type PreviewLine = {
  product: string;
  name: string;
  sku: string;
  unit_price: string;
  quantity: number;
  line_total: string;
  available: boolean;
};

export type OrderProblem = { code: string; product: string | null; available?: number; detail: string };

export type OrderPreview = {
  items: PreviewLine[];
  subtotal: string;
  shipping_cost: string;
  total: string;
  problems: OrderProblem[];
};

export type OrderConfirmation = {
  number: string;
  status: string;
  status_label: string;
  payment_method: string;
  payment_method_label: string;
  payment_status: string;
  payment_status_label: string;
  full_name: string;
  email: string;
  phone: string;
  shipping_line1: string;
  shipping_line2: string;
  shipping_city: string;
  shipping_postal_code: string;
  items: { product_name: string; product_sku: string; unit_price: string; quantity: number; line_total: string }[];
  subtotal: string;
  shipping_cost: string;
  total: string;
  created_at: string;
};

export type CheckoutForm = {
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  company_name: string;
  shipping_line1: string;
  shipping_line2: string;
  shipping_city: string;
  shipping_postal_code: string;
  note: string;
};

export type FieldErrors = Partial<Record<keyof CheckoutForm | "items" | "form", string[]>>;

export type SubmitResult =
  | { ok: true; order: OrderConfirmation }
  | { ok: false; status: number; errors: FieldErrors; problem?: OrderProblem };

/** Numéro marocain normalisé (+212XXXXXXXXX), ou null s'il est invalide. Même règle que le serveur. */
export function normalizeMoroccanPhone(value: string): string | null {
  const compact = value.replace(/[\s.\-()]/g, "");
  const match = /^(?:\+212|00212|0)([5-7]\d{8})$/.exec(compact);
  return match ? `+212${match[1]}` : null;
}

/** Contrôles immédiats côté navigateur ; le serveur revalide tout. */
export function validateCheckout(form: CheckoutForm): FieldErrors {
  const errors: FieldErrors = {};
  const required: (keyof CheckoutForm)[] = ["first_name", "last_name", "phone", "email", "shipping_line1", "shipping_city"];
  for (const field of required) if (!form[field].trim()) errors[field] = ["Ce champ est obligatoire."];
  if (form.phone.trim() && !normalizeMoroccanPhone(form.phone)) {
    errors.phone = ["Numéro marocain invalide : 10 chiffres commençant par 05, 06 ou 07 (ou +212…)."];
  }
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = ["Adresse e-mail invalide."];
  if (form.shipping_postal_code.trim() && !/^\d{5}$/.test(form.shipping_postal_code.trim())) {
    errors.shipping_postal_code = ["Code postal marocain : 5 chiffres."];
  }
  return errors;
}

export function getCheckoutKey(): string {
  try {
    const existing = sessionStorage.getItem(CHECKOUT_KEY);
    if (existing) return existing;
    const key = crypto.randomUUID();
    sessionStorage.setItem(CHECKOUT_KEY, key);
    return key;
  } catch {
    return crypto.randomUUID();
  }
}

// Requêtes anonymes, sans cookie : le serveur ne s'appuie sur aucune session.
const post = (path: string, body: unknown) =>
  fetch(`${API_URL}${path}`, {
    method: "POST",
    credentials: "omit",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });

export async function fetchPreview(items: OrderLineInput[]): Promise<OrderPreview> {
  const res = await post("/api/orders/preview/", { items });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function submitOrder(body: Record<string, unknown>): Promise<SubmitResult> {
  let res: Response;
  try {
    res = await post("/api/orders/", body);
  } catch {
    return { ok: false, status: 0, errors: { form: ["Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez."] } };
  }
  if (res.ok) return { ok: true, order: await res.json() };
  if (res.status === 400) return { ok: false, status: 400, errors: await res.json() };
  if (res.status === 409) {
    const problem: OrderProblem = await res.json();
    return { ok: false, status: 409, errors: { form: [problem.detail] }, problem };
  }
  if (res.status === 429) return { ok: false, status: 429, errors: { form: ["Trop de commandes envoyées. Réessayez dans un moment ou contactez-nous."] } };
  return { ok: false, status: res.status, errors: { form: [`Erreur serveur (${res.status}). Votre commande n'a pas été enregistrée, réessayez.`] } };
}
