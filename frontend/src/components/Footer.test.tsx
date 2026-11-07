import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CONTACT } from "@/lib/site";

import { Footer } from "./Footer";

describe("Footer sans coordonnées configurées", () => {
  it("n'invente aucune coordonnée et renvoie vers la page contact", () => {
    expect(CONTACT).toEqual({ phone: "", email: "", address: "", hours: "" });
    const { container } = render(<Footer />);
    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(screen.getByRole("link", { name: "Nous contacter" })).toHaveAttribute("href", "/contact");
    expect(container.textContent).not.toMatch(/exemple|00 00 00|Site de démonstration/);
  });
});
