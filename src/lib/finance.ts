import type {
  CompanySettings,
  Expense,
  FlashService,
  PaymentMethod,
  Product,
  Repair,
  RepairPart,
  Sale,
  ServicePayment,
  SparePart,
} from "./mb-store";

/** All calculations use integer hundredths to avoid floating-point drift. */
export function toMinor(value: number | undefined | null): number {
  const safe = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return Math.round(safe * 100);
}

export function fromMinor(value: number): number {
  return value / 100;
}

export function moneySum(values: number[]): number {
  return fromMinor(values.reduce((total, value) => total + toMinor(value), 0));
}

export function multiplyMoney(unitPrice: number, quantity: number): number {
  return fromMinor(toMinor(unitPrice) * quantity);
}

export function calculateSaleTotals(
  items: { price: number; quantity: number }[],
  discount = 0,
  taxPct = 0,
) {
  const subtotalMinor = items.reduce(
    (total, item) => total + toMinor(item.price) * item.quantity,
    0,
  );
  const discountMinor = Math.min(subtotalMinor, Math.max(0, toMinor(discount)));
  const taxableMinor = subtotalMinor - discountMinor;
  const safeTaxPct = Number.isFinite(taxPct) ? Math.max(0, taxPct) : 0;
  const taxMinor = Math.round((taxableMinor * safeTaxPct) / 100);
  return {
    subtotal: fromMinor(subtotalMinor),
    discount: fromMinor(discountMinor),
    tax: fromMinor(taxMinor),
    total: fromMinor(taxableMinor + taxMinor),
  };
}

export function partSellTotal(parts: RepairPart[] | undefined): number {
  // Legacy repairs had no part-price snapshot: their entered price already included parts.
  return fromMinor((parts ?? []).reduce(
    (total, part) => total + (part.unitPrice === undefined ? 0 : toMinor(part.unitPrice) * part.qty),
    0,
  ));
}

export function partCostTotal(
  parts: RepairPart[] | undefined,
  spareParts: SparePart[] = [],
): number {
  return fromMinor((parts ?? []).reduce((total, part) => {
    const fallback = spareParts.find((item) => item.id === part.partId)?.costPrice ?? 0;
    return total + toMinor(part.unitCost ?? fallback) * part.qty;
  }, 0));
}

export function repairTotal(repair: Repair): number {
  return moneySum([repair.repairPrice, repair.laborCost, partSellTotal(repair.usedParts)]);
}

export function flashTotal(service: FlashService): number {
  return moneySum([service.price, partSellTotal(service.usedParts)]);
}

export function serviceRemaining(total: number, paid: number): number {
  return fromMinor(Math.max(0, toMinor(total) - toMinor(paid)));
}

export interface FinanceState {
  sales: Sale[];
  products: Product[];
  repairs: Repair[];
  flashServices: FlashService[];
  spareParts: SparePart[];
  expenses: Expense[];
  servicePayments: ServicePayment[];
  settings: CompanySettings;
}

export interface CashEntry {
  id: string;
  source: "sale" | "repair" | "flash" | "expense";
  reference: string;
  description: string;
  method: PaymentMethod;
  amount: number;
  createdAt: string;
}

function fallbackServicePayments(
  service: Repair | FlashService,
  kind: "repair" | "flash",
): ServicePayment[] {
  const paid = kind === "repair" ? (service as Repair).deposit : (service as FlashService).paid;
  if (service.paymentsTracked || toMinor(paid) === 0) return [];
  return [{
    id: `legacy-${kind}-${service.id}`,
    serviceId: service.id,
    serviceKind: kind,
    amount: paid,
    method: service.paymentMethod ?? "cash",
    createdAt: service.createdAt,
    note: "Solde importé",
  }];
}

export function paymentsForService(
  service: Repair | FlashService,
  kind: "repair" | "flash",
  payments: ServicePayment[],
): ServicePayment[] {
  if (!service.paymentsTracked) return fallbackServicePayments(service, kind);
  return payments.filter((payment) => payment.serviceKind === kind && payment.serviceId === service.id);
}

export function collectedForService(
  service: Repair | FlashService,
  kind: "repair" | "flash",
  payments: ServicePayment[],
): number {
  return moneySum(paymentsForService(service, kind, payments).map((payment) => payment.amount));
}

export function buildCashEntries(state: FinanceState, from?: Date): CashEntry[] {
  const inRange = (date: string) => !from || new Date(date) >= from;
  const entries: CashEntry[] = [];

  state.sales.filter((sale) => sale.status === "completed" && inRange(sale.createdAt)).forEach((sale) => {
    entries.push({
      id: `sale-${sale.id}`,
      source: "sale",
      reference: sale.invoiceNumber,
      description: `Vente — ${sale.customerName}`,
      method: sale.payment,
      amount: sale.total,
      createdAt: sale.createdAt,
    });
  });

  state.repairs.forEach((repair) => {
    paymentsForService(repair, "repair", state.servicePayments)
      .filter((payment) => inRange(payment.createdAt))
      .forEach((payment) => entries.push({
        id: payment.id,
        source: "repair",
        reference: repair.serviceNumber,
        description: `Réparation — ${repair.customerName}`,
        method: payment.method,
        amount: payment.amount,
        createdAt: payment.createdAt,
      }));
  });

  state.flashServices.forEach((service) => {
    paymentsForService(service, "flash", state.servicePayments)
      .filter((payment) => inRange(payment.createdAt))
      .forEach((payment) => entries.push({
        id: payment.id,
        source: "flash",
        reference: service.serviceNumber,
        description: `${service.serviceType === "decode" ? "Décodage" : "Flash"} — ${service.customerName}`,
        method: payment.method,
        amount: payment.amount,
        createdAt: payment.createdAt,
      }));
  });

  state.expenses.filter((expense) => inRange(expense.createdAt)).forEach((expense) => {
    entries.push({
      id: `expense-${expense.id}`,
      source: "expense",
      reference: expense.bonDeCommande?.number ?? "Dépense",
      description: expense.description,
      method: expense.payment ?? "cash",
      amount: -Math.abs(expense.amount),
      createdAt: expense.createdAt,
    });
  });

  return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getFinancialSummary(state: FinanceState, from?: Date) {
  const inRange = (date: string) => !from || new Date(date) >= from;
  const sales = state.sales.filter((sale) => sale.status === "completed" && inRange(sale.createdAt));
  const repairs = state.repairs.filter((repair) => inRange(repair.createdAt));
  const flash = state.flashServices.filter((service) => inRange(service.createdAt));
  const expenses = state.expenses.filter((expense) => inRange(expense.createdAt));
  const entries = buildCashEntries(state, from);

  const salesRevenue = moneySum(sales.map((sale) => sale.total));
  const repairCollected = moneySum(repairs.map((repair) => collectedForService(repair, "repair", state.servicePayments)));
  const flashCollected = moneySum(flash.map((service) => collectedForService(service, "flash", state.servicePayments)));
  const collectedRevenue = moneySum([salesRevenue, repairCollected, flashCollected]);

  const earnedRepairs = repairs.filter((repair) => repair.status === "completed" || repair.status === "delivered");
  const earnedFlash = flash.filter((service) => service.status === "completed");
  const repairEarned = moneySum(earnedRepairs.map(repairTotal));
  const flashEarned = moneySum(earnedFlash.map(flashTotal));
  const earnedRevenue = moneySum([salesRevenue, repairEarned, flashEarned]);

  const productCost = moneySum(sales.flatMap((sale) => sale.items.map((item) => {
    const currentCost = state.products.find((product) => product.id === item.productId)?.cost ?? 0;
    return multiplyMoney(item.cost ?? currentCost, item.quantity);
  })));
  const servicePartCost = moneySum([
    ...earnedRepairs.map((repair) => partCostTotal(repair.usedParts, state.spareParts)),
    ...earnedFlash.map((service) => partCostTotal(service.usedParts, state.spareParts)),
  ]);
  const costOfGoods = moneySum([productCost, servicePartCost]);
  const totalExpenses = moneySum(expenses.map((expense) => expense.amount));
  const netProfit = moneySum([earnedRevenue, -costOfGoods, -totalExpenses]);

  const cashEntries = entries.filter((entry) => entry.method === "cash");
  const periodCashIn = moneySum(cashEntries.filter((entry) => entry.amount > 0).map((entry) => entry.amount));
  const periodCashOut = moneySum(cashEntries.filter((entry) => entry.amount < 0).map((entry) => -entry.amount));
  const allCashEntries = buildCashEntries(state).filter((entry) => entry.method === "cash");
  const cashBalance = moneySum([
    state.settings.cashOpeningBalance,
    ...allCashEntries.map((entry) => entry.amount),
  ]);
  const receivables = moneySum([
    ...repairs.filter((repair) => repair.status !== "cancelled").map((repair) => serviceRemaining(repairTotal(repair), repair.deposit)),
    ...flash.filter((service) => service.status !== "cancelled").map((service) => serviceRemaining(flashTotal(service), service.paid)),
  ]);

  return {
    salesRevenue,
    repairCollected,
    flashCollected,
    collectedRevenue,
    repairEarned,
    flashEarned,
    earnedRevenue,
    productCost,
    servicePartCost,
    costOfGoods,
    totalExpenses,
    netProfit,
    cashBalance,
    periodCashIn,
    periodCashOut,
    receivables,
    entries,
    sales,
    repairs,
    flash,
    expenses,
  };
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Espèces",
  card: "Carte",
  transfer: "Virement",
  mobile: "Paiement mobile",
};
