import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { QuoteForm } from "./QuoteForm";

function mockFetch(response: Partial<Response> | Error) {
  const fn =
    response instanceof Error
      ? vi.fn().mockRejectedValue(response)
      : vi.fn().mockResolvedValue({ ok: false, status: 200, json: async () => ({}), ...response });
  vi.stubGlobal("fetch", fn);
  return fn;
}

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Nom complet *"), "Client Test");
  await user.type(screen.getByLabelText("E-mail *"), "client@example.ma");
  await user.type(screen.getByLabelText("Téléphone *"), "+212612345678");
  await user.type(screen.getByLabelText("Ville *"), "Rabat");
  await user.type(screen.getByLabelText("Votre besoin *"), "Une caisse tactile");
  await user.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
}

describe("QuoteForm", () => {
  it("envoie la demande avec le produit concerné et affiche la confirmation", async () => {
    const fetch = mockFetch({ ok: true, status: 201 });
    render(<QuoteForm product={{ slug: "caisse-atlas", name: "Caisse Atlas" }} />);
    expect(screen.getByText("Caisse Atlas")).toBeInTheDocument();
    await fillAndSubmit();

    expect(await screen.findByText("Merci, votre demande a bien été envoyée !")).toBeInTheDocument();
    const [url, options] = fetch.mock.calls[0];
    expect(url).toMatch(/\/api\/quotes\/$/);
    const body = JSON.parse(options.body);
    expect(body).toMatchObject({ full_name: "Client Test", email: "client@example.ma", product: "caisse-atlas", website: "" });
  });

  it("affiche les erreurs de validation renvoyées par l'API, champ par champ", async () => {
    mockFetch({ status: 400, json: async () => ({ email: ["Saisissez une adresse e-mail valide."] }) });
    render(<QuoteForm product={null} />);
    await fillAndSubmit();

    expect(await screen.findByText("Saisissez une adresse e-mail valide.")).toBeInTheDocument();
    const email = screen.getByLabelText("E-mail *");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "email-error");
  });

  it("explique la limitation anti-spam (HTTP 429)", async () => {
    mockFetch({ status: 429 });
    render(<QuoteForm product={null} />);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Trop de demandes envoyées");
  });

  it("signale une erreur serveur sans perdre la saisie", async () => {
    mockFetch({ status: 500 });
    render(<QuoteForm product={null} />);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Erreur serveur (500)");
    expect(screen.getByLabelText("Nom complet *")).toHaveValue("Client Test");
  });

  it("signale une panne réseau", async () => {
    mockFetch(new TypeError("Failed to fetch"));
    render(<QuoteForm product={null} />);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de joindre le serveur");
  });

  it("garde le champ piège anti-robots hors de portée du visiteur", () => {
    render(<QuoteForm product={null} />);
    const honeypot = document.getElementById("website")!;
    expect(honeypot).toHaveAttribute("tabindex", "-1");
    expect(honeypot.closest("[aria-hidden]")).toHaveClass("hidden");
  });

  it("marque les champs obligatoires comme requis", () => {
    render(<QuoteForm product={null} />);
    for (const label of ["Nom complet *", "E-mail *", "Téléphone *", "Ville *", "Votre besoin *"]) {
      expect(screen.getByLabelText(label)).toBeRequired();
    }
  });
});
