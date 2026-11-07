import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

// next/image dépend de la configuration du serveur Next : en test unitaire, une simple <img>.
const NEXT_ONLY_PROPS = new Set(["fill", "preload", "priority", "sizes", "placeholder", "blurDataURL"]);

vi.mock("next/image", () => ({
  default: ({ src, alt, ...rest }: Record<string, unknown>) =>
    createElement("img", {
      src: typeof src === "string" ? src : (src as { src: string }).src,
      alt,
      ...Object.fromEntries(Object.entries(rest).filter(([key]) => !NEXT_ONLY_PROPS.has(key))),
    }),
}));
