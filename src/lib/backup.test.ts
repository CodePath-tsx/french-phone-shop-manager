import { describe, expect, it } from "vitest";
import { createBackup, parseBackup } from "./backup";

const settings = {
  name: "Boutique", currency: "DZD", language: "ar", taxPct: 0,
  printerSize: "80mm", theme: "light", timezone: "Africa/Algiers",
};

describe("sauvegarde JSON", () => {
  it("accepte l'ancien export brut et force le français", () => {
    const result = parseBackup(JSON.stringify({ products: [], settings }));
    expect(result.settings?.language).toBe("fr");
    expect(result.settings?.cashOpeningBalance).toBe(0);
  });

  it("accepte l'enveloppe Zustand sans la imbriquer une seconde fois", () => {
    const result = parseBackup(JSON.stringify({ state: { products: [{ id: "p1", name: "Test" }] }, version: 0 }));
    expect(result.products?.[0]?.id).toBe("p1");
  });

  it("refuse un JSON invalide sans produire de données partielles", () => {
    expect(() => parseBackup("{broken")).toThrow("illisible");
    expect(() => parseBackup(JSON.stringify({ products: "bad" }))).toThrow("invalide");
  });

  it("crée une sauvegarde relisible", () => {
    const backup = createBackup({ products: [], settings });
    expect(parseBackup(backup).settings?.name).toBe("Boutique");
  });
});
