import { describe, expect, it } from "vitest";

import { formatMAD, FREE_SHIPPING_THRESHOLD_CENTS, SHIPPING_COST_CENTS, toCents } from "./format";

describe("toCents", () => {
  it.each([
    ["6900.00", 690000],
    ["6900.5", 690050],
    ["0.10", 10],
    ["33.33", 3333],
    ["12", 1200],
    ["0", 0],
  ])("%s → %i centimes", (price, cents) => {
    expect(toCents(price)).toBe(cents);
  });

  it("évite les erreurs d'arrondi des nombres flottants", () => {
    // 0.1 + 0.2 !== 0.3 en flottant ; en centimes entiers le calcul est exact.
    expect(toCents("0.10") + toCents("0.20")).toBe(toCents("0.30"));
    expect(toCents("33.33") * 3).toBe(9999);
  });
});

describe("formatMAD", () => {
  it.each([
    ["6900.00", "6 900,00 MAD"],
    ["1234567.89", "1 234 567,89 MAD"],
    ["0.5", "0,50 MAD"],
    ["999", "999,00 MAD"],
  ])("formate la chaîne %s", (value, expected) => {
    expect(formatMAD(value)).toBe(expected);
  });

  it("formate un montant en centimes", () => {
    expect(formatMAD(2_580_000)).toBe("25 800,00 MAD");
    expect(formatMAD(5)).toBe("0,05 MAD");
  });
});

describe("règles de livraison", () => {
  it("reprend exactement les valeurs du backend (2 000 MAD, 50 MAD)", () => {
    expect(FREE_SHIPPING_THRESHOLD_CENTS).toBe(200_000);
    expect(SHIPPING_COST_CENTS).toBe(5_000);
  });
});
