import { describe, expect, it } from "vitest";
import {
  buildCashEntries,
  calculateSaleTotals,
  flashTotal,
  getFinancialSummary,
  partSellTotal,
  repairTotal,
  serviceRemaining,
} from "./finance";
import type { FinanceState } from "./finance";

const settings: FinanceState["settings"] = {
  name: "Test", currency: "DZD", language: "fr", taxPct: 0,
  printerSize: "80mm", theme: "light", timezone: "Africa/Algiers", cashOpeningBalance: 1000,
};

function state(patch: Partial<FinanceState> = {}): FinanceState {
  return {
    sales: [], products: [], repairs: [], flashServices: [], spareParts: [],
    expenses: [], servicePayments: [], settings, ...patch,
  };
}

describe("calculs monétaires exacts", () => {
  it("calcule remise et TVA en centimes sans erreur binaire", () => {
    expect(calculateSaleTotals([{ price: 0.1, quantity: 3 }, { price: 0.2, quantity: 2 }], 0.05, 20)).toEqual({
      subtotal: 0.7, discount: 0.05, tax: 0.13, total: 0.78,
    });
  });

  it("ajoute le prix des pièces à la main-d'œuvre", () => {
    const parts = [{ partId: "p1", partName: "Écran", qty: 2, unitPrice: 2500, unitCost: 1800 }];
    expect(partSellTotal(parts)).toBe(5000);
    expect(repairTotal({ repairPrice: 1500, laborCost: 0, usedParts: parts } as never)).toBe(6500);
    expect(flashTotal({ price: 800, usedParts: parts } as never)).toBe(5800);
  });

  it("ne considère jamais le reste dû comme encaissé", () => {
    const repair = {
      id: "r1", serviceNumber: "REP-1", customerName: "Client", deviceModel: "iPhone",
      deviceType: "iPhone", fault: "Écran", repairPrice: 5000, laborCost: 0,
      deposit: 1000, remaining: 4000, status: "completed", barcode: "REP-1",
      createdAt: "2026-12-17T09:00:00.000Z",
    } as FinanceState["repairs"][number];
    const result = getFinancialSummary(state({ repairs: [repair] }));
    expect(result.repairCollected).toBe(1000);
    expect(result.cashBalance).toBe(2000);
    expect(result.repairEarned).toBe(5000);
    expect(result.receivables).toBe(4000);
    expect(serviceRemaining(5000, 1000)).toBe(4000);
  });

  it("sépare les espèces des autres paiements et soustrait seulement les dépenses en espèces", () => {
    const sale = {
      id: "s1", invoiceNumber: "REC-1", customerName: "Client", items: [],
      subtotal: 2000, discount: 0, taxPct: 0, total: 2000, payment: "card",
      status: "completed", cashierId: "u1", createdAt: "2026-12-17T10:00:00.000Z",
    } as FinanceState["sales"][number];
    const expense = {
      id: "e1", type: "other", description: "Transport", amount: 200,
      payment: "cash", createdAt: "2026-12-17T11:00:00.000Z",
    } as FinanceState["expenses"][number];
    const current = state({ sales: [sale], expenses: [expense] });
    expect(getFinancialSummary(current).cashBalance).toBe(800);
    expect(buildCashEntries(current)).toHaveLength(2);
  });

  it("utilise le coût historique des articles vendus", () => {
    const sale = {
      id: "s1", invoiceNumber: "REC-1", customerName: "Client",
      items: [{ productId: "p1", name: "Produit", price: 100, cost: 40, quantity: 2, subtotal: 200 }],
      subtotal: 200, discount: 0, taxPct: 0, total: 200, payment: "cash",
      status: "completed", cashierId: "u1", createdAt: "2026-12-17T10:00:00.000Z",
    } as FinanceState["sales"][number];
    const product = { id: "p1", cost: 90 } as FinanceState["products"][number];
    expect(getFinancialSummary(state({ sales: [sale], products: [product] })).productCost).toBe(80);
  });
});
