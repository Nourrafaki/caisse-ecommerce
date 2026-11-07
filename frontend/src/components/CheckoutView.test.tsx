import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LAST_ORDER_KEY, normalizeMoroccanPhone, type OrderPreview, validateCheckout } from "@/lib/checkout";

import { CartProvider } from "./CartProvider";
import { CheckoutView } from "./CheckoutView";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));

const CART = [{ slug: "caisse", name: "Caisse", price: "1490.00", image: null, quantity: 2 }];
const PREVIEW: OrderPreview = {
  items: [{ product: "caisse", name: "Caisse", sku: "C1", unit_price: "1490.00", quantity: 2, line_total: "2980.00", available: true }],
  subtotal: "2980.00",
  shipping_cost: "0.00",
  total: "2980.00",
  problems: [],
};
const ORDER = { number: "CMD-ABCD1234", total: "2980.00", email: "salma@example.ma", items: [] };

const json = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });
type FetchMock = (url: string, init?: RequestInit) => Promise<ReturnType<typeof json>>;

function mockApi(orderResponse: ReturnType<typeof json>, preview = PREVIEW) {
  const fetch = vi.fn<FetchMock>((url) => Promise.resolve(url.endsWith("/preview/") ? json(200, preview) : orderResponse));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function renderCheckout() {
  localStorage.setItem("leader-caisse-cart", JSON.stringify(CART));
  return render(
    <CartProvider>
      <CheckoutView />
    </CartProvider>,
  );
}

async function fillForm() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/^Prénom/), "Salma");
  await user.type(screen.getByLabelText(/^Nom/), "Benani");
  await user.type(screen.getByLabelText(/^Téléphone/), "06 12 34 56 78");
  await user.type(screen.getByLabelText(/^E-mail/), "salma@example.ma");
  await user.type(screen.getByLabelText(/^Adresse/), "12 rue des Orangers");
  await user.type(screen.getByLabelText(/^Ville/), "Casablanca");
  return user;
}

beforeEach(() => {
  replace.mockReset();
  sessionStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe("règles du formulaire", () => {
  it("normalise les numéros marocains", () => {
    expect(normalizeMoroccanPhone("06 12 34 56 78")).toBe("+212612345678");
    expect(normalizeMoroccanPhone("+212 5 22 12 34 56")).toBe("+212522123456");
    expect(normalizeMoroccanPhone("00212712345678")).toBe("+212712345678");
    expect(normalizeMoroccanPhone("0812345678")).toBeNull();
    expect(normalizeMoroccanPhone("+33612345678")).toBeNull();
  });

  it("signale les champs obligatoires et les formats invalides", () => {
    const errors = validateCheckout({
      first_name: "", last_name: "B", phone: "12", email: "x@", company_name: "",
      shipping_line1: "", shipping_line2: "", shipping_city: "Rabat", shipping_postal_code: "123", note: "",
    });
    expect(Object.keys(errors).sort()).toEqual(["email", "first_name", "phone", "shipping_line1", "shipping_postal_code"]);
  });
});

describe("CheckoutView", () => {
  it("affiche le récapitulatif calculé par le serveur et le paiement à la livraison", async () => {
    mockApi(json(201, ORDER));
    renderCheckout();
    expect(await screen.findByText("Total à payer à la livraison")).toBeInTheDocument();
    expect(screen.getAllByText("2 980,00 MAD").length).toBeGreaterThan(0);
    expect(screen.getByText("Offerte")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Paiement à la livraison/ })).toBeChecked();
  });

  it("bloque l'envoi tant que le formulaire est invalide, sans appeler l'API de commande", async () => {
    const fetch = mockApi(json(201, ORDER));
    renderCheckout();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Confirmer la commande" }));
    expect(screen.getByLabelText(/^Prénom/)).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(screen.getByLabelText(/^Prénom/)).toHaveFocus());
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith("/api/orders/"))).toHaveLength(0);
  });

  it("envoie la commande sans aucun prix, vide le panier et ouvre la confirmation", async () => {
    const fetch = mockApi(json(201, ORDER));
    renderCheckout();
    await screen.findByText("Total à payer à la livraison");
    const user = await fillForm();
    await user.click(screen.getByRole("button", { name: "Confirmer la commande" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/commande/confirmation?numero=CMD-ABCD1234"));
    const call = fetch.mock.calls.find(([url]) => String(url).endsWith("/api/orders/"))!;
    const body = JSON.parse((call[1] as RequestInit).body as string);
    expect(body).toMatchObject({ payment_method: "cod", first_name: "Salma", items: [{ product: "caisse", quantity: 2 }] });
    expect(body.idempotency_key).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.stringify(body)).not.toMatch(/price|total/);
    expect((call[1] as RequestInit).credentials).toBe("omit");
    expect(JSON.parse(localStorage.getItem("leader-caisse-cart")!)).toEqual([]);
    expect(JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY)!).number).toBe("CMD-ABCD1234");
  });

  it("réutilise la même clé anti-doublon après une erreur réseau", async () => {
    const fetch = vi.fn<FetchMock>((url) =>
      url.endsWith("/preview/") ? Promise.resolve(json(200, PREVIEW)) : Promise.reject(new TypeError("Failed to fetch")),
    );
    vi.stubGlobal("fetch", fetch);
    renderCheckout();
    await screen.findByText("Total à payer à la livraison");
    const user = await fillForm();
    await user.click(screen.getByRole("button", { name: "Confirmer la commande" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de joindre le serveur");
    await user.click(screen.getByRole("button", { name: "Confirmer la commande" }));
    const keys = fetch.mock.calls
      .filter(([url]) => String(url).endsWith("/api/orders/"))
      .map(([, init]) => JSON.parse((init as RequestInit).body as string).idempotency_key);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it("affiche les erreurs du serveur sous les champs", async () => {
    mockApi(json(400, { phone: ["Numéro marocain invalide."] }));
    renderCheckout();
    await screen.findByText("Total à payer à la livraison");
    const user = await fillForm();
    await user.click(screen.getByRole("button", { name: "Confirmer la commande" }));
    expect(await screen.findByText("Numéro marocain invalide.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Téléphone/)).toHaveAttribute("aria-invalid", "true");
    expect(replace).not.toHaveBeenCalled();
  });

  it("explique un stock insuffisant (409) et garde le panier", async () => {
    mockApi(json(409, { code: "insufficient_stock", product: "caisse", available: 1, detail: "Stock insuffisant pour « Caisse »" }));
    renderCheckout();
    await screen.findByText("Total à payer à la livraison");
    const user = await fillForm();
    await user.click(screen.getByRole("button", { name: "Confirmer la commande" }));
    expect(await screen.findByText(/Stock insuffisant pour « Caisse »/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("leader-caisse-cart")!)).toHaveLength(1);
  });

  it("désactive la confirmation si le serveur signale un problème de stock", async () => {
    mockApi(json(201, ORDER), {
      ...PREVIEW,
      items: [{ ...PREVIEW.items[0], available: false }],
      problems: [{ code: "insufficient_stock", product: "caisse", available: 1, detail: "« Caisse » : 1 disponible(s), 2 demandé(s)." }],
    });
    renderCheckout();
    expect(await screen.findByText("« Caisse » : 1 disponible(s), 2 demandé(s).")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmer la commande" })).toBeDisabled();
  });
});
