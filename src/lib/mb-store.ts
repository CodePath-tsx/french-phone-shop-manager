/**
 * ManagByte offline data store — v3 (Phone Shop Edition)
 * Browser mode : persists to localStorage via Zustand persist middleware.
 * Electron mode: loads initial state from SQLite synchronously (getStateSync),
 *                then syncs every mutation to SQLite via fire-and-forget IPC.
 */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { pushNotice } from "@/lib/push-notice";
import { calculateSaleTotals, flashTotal, fromMinor, repairTotal, serviceRemaining, toMinor } from "@/lib/finance";

/* ─────────────────────── Base Types ─────────────────────── */

export type Role = "administrator" | "manager" | "cashier";

export interface User {
  id: string; username: string; displayName: string; email: string;
  passwordHash: string; role: Role; active: boolean;
  lastLoginAt?: string; createdAt: string;
}

export interface Category {
  id: string; name: string; description?: string; color: string;
  parentId?: string; active: boolean; createdAt: string;
}

export interface Product {
  id: string; name: string; sku: string; barcode?: string;
  categoryId?: string; cost: number; price: number;
  stock: number; minStock: number; image?: string;
  description?: string; active: boolean; createdAt: string;
  // kept for backward compat but no longer exposed in UI
  saleType?: "piece"; unit?: string;
}

export interface Customer {
  id: string; name: string; phone?: string; email?: string;
  address?: string; notes?: string; balance: number; createdAt: string;
}

export interface Supplier {
  id: string; name: string; phone?: string; email?: string;
  address?: string; balance: number; createdAt: string;
}

export type PaymentMethod = "cash" | "card" | "transfer" | "mobile";
export type SaleStatus   = "completed" | "refunded" | "held" | "cancelled";

export interface SaleItem {
  productId: string; name: string; price: number;
  /** Purchase cost captured at sale time for stable historical margins. */
  cost?: number;
  quantity: number; subtotal: number;
}

export interface Sale {
  id: string; invoiceNumber: string; customerId?: string;
  customerName: string; items: SaleItem[];
  subtotal: number; discount: number; taxPct: number; total: number;
  payment: PaymentMethod; status: SaleStatus;
  cashierId: string; createdAt: string;
}

export type StockMovementType = "in" | "out" | "adj" | "transfer";
export interface StockMovement {
  id: string; productId: string; productName: string;
  type: StockMovementType; quantity: number;
  before: number; after: number; reason?: string;
  userId: string; createdAt: string;
}

export type ExpenseType = "product" | "other";

export interface BonDeCommandeItem {
  description: string; quantity: number; unit: string;
  unitPrice: number; total: number;
}
export interface BonDeCommande {
  number: string; supplierName: string; supplierAddress?: string;
  supplierPhone?: string; deliveryAddress?: string; deliveryCity?: string;
  items: BonDeCommandeItem[]; subtotal: number; shipping: number;
  taxPct: number; tax: number; total: number;
  conditions?: string; authorizedBy?: string;
}

export interface Expense {
  id: string; type: ExpenseType; description: string;
  amount: number; reference?: string; productId?: string;
  payment?: PaymentMethod;
  bonDeCommande?: BonDeCommande; createdAt: string;
}

export type LicenseType = "trial" | "lifetime" | "subscription" | "enterprise";
export interface License {
  key: string; type: LicenseType; machineId: string;
  activatedAt: string; expiresAt?: string; ownerName: string;
}

export interface CompanySettings {
  name: string; logo?: string; currency: string;
  language: "fr"; taxPct: number;
  printerSize: "58mm" | "80mm" | "A4"; theme: "light" | "dark";
  timezone: string; address?: string; phone?: string; taxId?: string;
  /** Cash physically present before the first recorded application transaction. */
  cashOpeningBalance: number;
}

export interface AuditLog {
  id: string; userId: string; userName: string; action: string;
  entity: string; entityId?: string; details?: string; createdAt: string;
}

/* ─────────────────────── Phone Shop Types ─────────────────────── */

export interface SparePart {
  id: string;
  name: string;
  reference?: string;
  brand?: string;
  supplier?: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  location?: string;
  entryDate: string;
  compatibleModels?: string;
  notes?: string;
  createdAt: string;
}

export type RepairStatus = "pending" | "in_progress" | "completed" | "delivered" | "cancelled";
export const REPAIR_STATUS_LABELS: Record<RepairStatus, string> = {
  pending:     "En attente",
  in_progress: "En cours",
  completed:   "Terminé",
  delivered:   "Livré",
  cancelled:   "Annulé",
};

export interface RepairPart {
  partId: string;
  partName: string;
  qty: number;
  /** Catalog values captured when the service is saved. */
  unitPrice?: number;
  unitCost?: number;
}

export interface Repair {
  id: string;
  serviceNumber: string;
  customerName: string;
  customerPhone?: string;
  deviceModel: string;
  deviceType: string;
  fault: string;
  repairPrice: number;
  deposit: number;
  remaining: number;
  laborCost: number;
  technician?: string;
  status: RepairStatus;
  notes?: string;
  barcode: string;
  usedParts?: RepairPart[];
  paymentMethod?: PaymentMethod;
  paymentsTracked?: boolean;
  createdAt: string;
  completedAt?: string;
}

export type FlashType   = "flash" | "decode";
export type FlashStatus = "pending" | "in_progress" | "completed" | "cancelled";
export const FLASH_STATUS_LABELS: Record<FlashStatus, string> = {
  pending:     "En attente",
  in_progress: "En cours",
  completed:   "Terminé",
  cancelled:   "Annulé",
};
export const FLASH_TYPE_LABELS: Record<FlashType, string> = {
  flash:  "Flash",
  decode: "Décodage",
};

export interface FlashService {
  id: string;
  serviceNumber: string;
  customerName: string;
  customerPhone?: string;
  deviceModel: string;
  brand?: string;
  imei?: string;
  serviceType: FlashType;
  price: number;
  paid: number;
  remaining: number;
  technician?: string;
  status: FlashStatus;
  notes?: string;
  barcode: string;
  usedParts?: RepairPart[];
  paymentMethod?: PaymentMethod;
  paymentsTracked?: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface ServicePayment {
  id: string;
  serviceKind: "repair" | "flash";
  serviceId: string;
  amount: number;
  method: PaymentMethod;
  createdAt: string;
  note?: string;
}

/* ─────────────────────── Electron IPC ─────────────────────── */

const _eapi = (): any =>
  typeof window !== "undefined" ? (window as any).electronAPI ?? null : null;

export const isElectron: boolean =
  typeof window !== "undefined" && !!(window as any).electronAPI?.isElectron;

function syncDb(method: string, ...args: unknown[]): void {
  const api = _eapi();
  if (!api) return;
  const fn = api[method] as ((...a: unknown[]) => Promise<unknown>) | undefined;
  if (typeof fn === "function") {
    fn.apply(api, args).catch((e: unknown) =>
      console.error(`[LogixStore DB] ${method} failed:`, e),
    );
  }
}

function loadElectronState(): Record<string, unknown> | null {
  try {
    const api = _eapi();
    if (!api?.getStateSync) return null;
    return api.getStateSync() as Record<string, unknown>;
  } catch { return null; }
}
const _es = loadElectronState();

/* ─────────────────────── Storage ─────────────────────── */

const noopStorage = () => ({
  getItem:    (_n: string): null      => null,
  setItem:    (_n: string, _v: string): void => {},
  removeItem: (_n: string): void      => {},
});

/* ─────────────────────── State Interface ─────────────────────── */

interface State {
  users: User[]; categories: Category[]; products: Product[];
  customers: Customer[]; suppliers: Supplier[]; sales: Sale[];
  movements: StockMovement[]; expenses: Expense[];
  license: License | null; settings: CompanySettings;
  auditLogs: AuditLog[]; heldSales: Sale[];
  spareParts: SparePart[]; repairs: Repair[]; flashServices: FlashService[];
  servicePayments: ServicePayment[];
  seeded: boolean; setupCompleted: boolean;

  setUsers: (u: User[]) => void;
  upsertUser: (u: User) => void;
  removeUser: (id: string) => void;

  upsertCategory: (c: Category) => void;
  removeCategory: (id: string) => void;

  upsertProduct: (p: Product) => void;
  removeProduct: (id: string) => void;

  upsertCustomer: (c: Customer) => void;
  removeCustomer: (id: string) => void;

  upsertSupplier: (s: Supplier) => void;
  removeSupplier: (id: string) => void;

  addSale: (s: Sale) => void;
  updateSale: (s: Sale) => void;
  holdSale: (s: Sale) => void;
  releaseHeld: (id: string) => Sale | undefined;

  addMovement: (m: StockMovement) => void;
  addExpense: (e: Expense) => void;
  removeExpense: (id: string) => void;

  setLicense: (l: License | null) => void;
  setSettings: (s: Partial<CompanySettings>) => void;
  addAudit: (a: AuditLog) => void;

  /* Phone Shop */
  upsertSparePart: (p: SparePart) => void;
  removeSparePart: (id: string) => void;
  upsertRepair: (r: Repair) => void;
  removeRepair: (id: string) => void;
  upsertFlashService: (f: FlashService) => void;
  removeFlashService: (id: string) => void;

  markSeeded: () => void;
  markSetupCompleted: () => void;
  resetAll: () => void;
}

const defaultSettings: CompanySettings = {
  name: "LogixStore", currency: "DZD", language: "fr",
  taxPct: 0, printerSize: "80mm", theme: "light",
  timezone: "Africa/Algiers", cashOpeningBalance: 0,
};

function reconcileServiceParts(
  spareParts: SparePart[],
  oldParts: RepairPart[],
  newParts: RepairPart[],
  reason: string,
  now: string,
): { spareParts: SparePart[]; movements: StockMovement[] } {
  const deltas: Record<string, number> = {};
  for (const part of oldParts) deltas[part.partId] = (deltas[part.partId] ?? 0) - part.qty;
  for (const part of newParts) {
    if (!Number.isInteger(part.qty) || part.qty <= 0) throw new Error("La quantité des pièces doit être un entier positif.");
    deltas[part.partId] = (deltas[part.partId] ?? 0) + part.qty;
  }
  const movements: StockMovement[] = [];
  const updated = spareParts.map((part) => {
    const delta = deltas[part.id] ?? 0;
    if (delta === 0) return part;
    const after = part.stock - delta;
    if (after < 0) throw new Error(`Stock insuffisant pour « ${part.name} » : ${part.stock} disponible(s).`);
    movements.push({
      id: crypto.randomUUID(), productId: part.id, productName: part.name,
      type: delta > 0 ? "out" : "in", quantity: Math.abs(delta),
      before: part.stock, after, reason, userId: "system", createdAt: now,
    });
    return { ...part, stock: after };
  });
  const missing = newParts.find((part) => !spareParts.some((item) => item.id === part.partId));
  if (missing) throw new Error(`La pièce « ${missing.partName} » n'existe plus dans le stock.`);
  return { spareParts: updated, movements };
}

function updatePaymentHistory(
  payments: ServicePayment[],
  existing: Repair | FlashService | undefined,
  service: Repair | FlashService,
  kind: "repair" | "flash",
  paid: number,
  now: string,
): ServicePayment[] {
  const result = [...payments];
  if (existing && !existing.paymentsTracked) {
    const oldPaid = kind === "repair" ? (existing as Repair).deposit : (existing as FlashService).paid;
    if (toMinor(oldPaid) !== 0) {
      result.unshift({
        id: `legacy-${kind}-${existing.id}`, serviceKind: kind, serviceId: existing.id,
        amount: oldPaid, method: existing.paymentMethod ?? "cash",
        createdAt: existing.createdAt, note: "Solde initial",
      });
    }
  }
  const previousPaid = existing
    ? kind === "repair" ? (existing as Repair).deposit : (existing as FlashService).paid
    : 0;
  const delta = fromMinor(toMinor(paid) - toMinor(previousPaid));
  if (delta !== 0) {
    result.unshift({
      id: crypto.randomUUID(), serviceKind: kind, serviceId: service.id,
      amount: delta, method: service.paymentMethod ?? "cash", createdAt: now,
      note: delta > 0 ? "Encaissement" : "Correction / remboursement",
    });
  }
  return result;
}

/* ─────────────────────── Store ─────────────────────── */

export const useMBStore = create<State>()(
  persist(
    (set, get) => ({
      users:          (_es?.users          as User[])          ?? [],
      categories:     (_es?.categories     as Category[])      ?? [],
      products:       (_es?.products       as Product[])       ?? [],
      customers:      (_es?.customers      as Customer[])      ?? [],
      suppliers:      (_es?.suppliers      as Supplier[])      ?? [],
      sales:          (_es?.sales          as Sale[])          ?? [],
      movements:      (_es?.movements      as StockMovement[]) ?? [],
      expenses:       (_es?.expenses       as Expense[])       ?? [],
      license:        (_es?.license        as License | null)  ?? null,
      settings:       { ...defaultSettings, ...((_es?.settings as Partial<CompanySettings> | undefined) ?? {}), language: "fr" },
      auditLogs:      (_es?.auditLogs      as AuditLog[])      ?? [],
      heldSales:      (_es?.heldSales      as Sale[])          ?? [],
      spareParts:     (_es?.spareParts     as SparePart[])     ?? [],
      repairs:        (_es?.repairs        as Repair[])        ?? [],
      flashServices:  (_es?.flashServices  as FlashService[])  ?? [],
      servicePayments: (_es?.servicePayments as ServicePayment[]) ?? [],
      seeded:         (_es?.seeded         as boolean)         ?? false,
      setupCompleted: (_es?.setupCompleted as boolean)         ?? false,

      setUsers: (users) => { set({ users }); syncDb("setUsers", users); },
      upsertUser: (u) => {
        set((s) => ({ users: s.users.some((x) => x.id === u.id) ? s.users.map((x) => x.id === u.id ? u : x) : [...s.users, u] }));
        syncDb("upsertUser", u);
      },
      removeUser: (id) => { set((s) => ({ users: s.users.filter((u) => u.id !== id) })); syncDb("removeUser", id); },

      upsertCategory: (c) => {
        set((s) => ({ categories: s.categories.some((x) => x.id === c.id) ? s.categories.map((x) => x.id === c.id ? c : x) : [...s.categories, c] }));
        syncDb("upsertCategory", c);
      },
      removeCategory: (id) => { set((s) => ({ categories: s.categories.filter((c) => c.id !== id) })); syncDb("removeCategory", id); },

      upsertProduct: (p) => {
        set((s) => ({ products: s.products.some((x) => x.id === p.id) ? s.products.map((x) => x.id === p.id ? p : x) : [...s.products, p] }));
        syncDb("upsertProduct", p);
      },
      removeProduct: (id) => { set((s) => ({ products: s.products.filter((p) => p.id !== id) })); syncDb("removeProduct", id); },

      upsertCustomer: (c) => {
        set((s) => ({ customers: s.customers.some((x) => x.id === c.id) ? s.customers.map((x) => x.id === c.id ? c : x) : [...s.customers, c] }));
        syncDb("upsertCustomer", c);
      },
      removeCustomer: (id) => { set((s) => ({ customers: s.customers.filter((c) => c.id !== id) })); syncDb("removeCustomer", id); },

      upsertSupplier: (sp) => {
        set((s) => ({ suppliers: s.suppliers.some((x) => x.id === sp.id) ? s.suppliers.map((x) => x.id === sp.id ? sp : x) : [...s.suppliers, sp] }));
        syncDb("upsertSupplier", sp);
      },
      removeSupplier: (id) => { set((s) => ({ suppliers: s.suppliers.filter((c) => c.id !== id) })); syncDb("removeSupplier", id); },

      addSale: (sale) => {
        if (sale.items.length === 0) throw new Error("Le panier est vide.");
        const now = new Date().toISOString();
        const updatedProducts: Product[] = [];
        const movements: StockMovement[] = [];
        const normalizedItems = sale.items.map((item) => {
          const product = get().products.find((x) => x.id === item.productId);
          if (!product) throw new Error(`Le produit « ${item.name} » est introuvable.`);
          if (!Number.isInteger(item.quantity) || item.quantity <= 0) throw new Error("Les quantités vendues doivent être des entiers positifs.");
          const after = product.stock - item.quantity;
          if (after < 0) throw new Error(`Stock insuffisant pour « ${product.name} ».`);
          updatedProducts.push({ ...product, stock: after });
          movements.push({ id: crypto.randomUUID(), productId: product.id, productName: product.name, type: "out", quantity: item.quantity, before: product.stock, after, reason: `Vente ${sale.invoiceNumber}`, userId: sale.cashierId, createdAt: now });
          return { ...item, cost: item.cost ?? product.cost, subtotal: fromMinor(toMinor(item.price) * item.quantity) };
        });
        const totals = calculateSaleTotals(normalizedItems, sale.discount, sale.taxPct);
        const normalizedSale: Sale = { ...sale, items: normalizedItems, ...totals };
        set((s) => ({
          sales: [normalizedSale, ...s.sales],
          products: s.products.map((p) => updatedProducts.find((x) => x.id === p.id) ?? p),
          movements: [...movements, ...s.movements],
        }));
        syncDb("addSaleWithMovements", { sale: normalizedSale, updatedProducts, movements });
        const settings = get().settings;
        pushNotice("success", `Vente ${sale.invoiceNumber}`, `${sale.customerName} — ${formatMoney(sale.total, settings.currency)}`);
        for (const p of updatedProducts) {
          if (p.stock <= 0) pushNotice("error", "Rupture de stock", `${p.name} — plus de stock`);
          else if (p.stock <= p.minStock) pushNotice("warning", "Stock bas", `${p.name} — ${p.stock} restant(s)`);
        }
      },
      updateSale: (sale) => {
        const existing = get().sales.find((item) => item.id === sale.id);
        if (!existing) throw new Error("Vente introuvable.");
        const now = new Date().toISOString();
        const movements: StockMovement[] = [];
        let products = get().products;
        if (existing.status === "completed" && sale.status === "refunded") {
          products = products.map((product) => {
            const quantity = existing.items.filter((item) => item.productId === product.id).reduce((sum, item) => sum + item.quantity, 0);
            if (!quantity) return product;
            const after = product.stock + quantity;
            movements.push({ id: crypto.randomUUID(), productId: product.id, productName: product.name, type: "in", quantity, before: product.stock, after, reason: `Remboursement ${sale.invoiceNumber}`, userId: sale.cashierId, createdAt: now });
            return { ...product, stock: after };
          });
        }
        set((s) => ({ sales: s.sales.map((x) => x.id === sale.id ? sale : x), products, movements: [...movements, ...s.movements] }));
        syncDb("updateSale", sale);
        products.filter((product) => existing.items.some((item) => item.productId === product.id))
          .forEach((product) => syncDb("upsertProduct", product));
        movements.forEach((movement) => syncDb("addMovement", movement));
      },
      holdSale: (sale) => { set((s) => ({ heldSales: [sale, ...s.heldSales] })); syncDb("holdSale", sale); },
      releaseHeld: (id) => {
        const sale = get().heldSales.find((s) => s.id === id);
        if (sale) { set((s) => ({ heldSales: s.heldSales.filter((x) => x.id !== id) })); syncDb("releaseHeld", id); }
        return sale;
      },

      addMovement: (m) => { set((s) => ({ movements: [m, ...s.movements] })); syncDb("addMovement", m); },

      addExpense: (e) => {
        if (!Number.isFinite(e.amount) || e.amount <= 0) throw new Error("Le montant de la dépense doit être supérieur à zéro.");
        set((s) => ({ expenses: [{ ...e, payment: e.payment ?? "cash" }, ...s.expenses] }));
        syncDb("addExpense", e);
        pushNotice("info", "Dépense enregistrée", `${e.description} — ${formatMoney(e.amount, get().settings.currency)}`);
      },
      removeExpense: (id) => { set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) })); syncDb("removeExpense", id); },

      setLicense: (license) => { set({ license }); syncDb("setLicense", license); },
      setSettings: (patch) => { set((s) => ({ settings: { ...s.settings, ...patch } })); syncDb("setSettings", patch); },
      addAudit: (a) => { set((s) => ({ auditLogs: [a, ...s.auditLogs].slice(0, 5000) })); syncDb("addAudit", a); },

      /* ── Phone Shop ── */
      upsertSparePart: (p) => {
        set((s) => ({ spareParts: s.spareParts.some((x) => x.id === p.id) ? s.spareParts.map((x) => x.id === p.id ? p : x) : [...s.spareParts, p] }));
        syncDb("upsertSparePart", p);
        if (p.stock <= p.minStock) {
          pushNotice("warning", "Stock faible — pièce", `${p.name} — ${p.stock} restant(s)`);
        }
      },
      removeSparePart: (id) => { set((s) => ({ spareParts: s.spareParts.filter((p) => p.id !== id) })); syncDb("removeSparePart", id); },

      upsertRepair: (repair) => {
        const existing = get().repairs.find((x) => x.id === repair.id);
        const now = new Date().toISOString();
        const total = repairTotal(repair);
        if (repair.deposit < 0 || toMinor(repair.deposit) > toMinor(total)) {
          throw new Error("Le montant encaissé doit être compris entre zéro et le total de la réparation.");
        }
        const normalized: Repair = {
          ...repair, remaining: serviceRemaining(total, repair.deposit), paymentsTracked: true,
        };
        const stock = reconcileServiceParts(get().spareParts, existing?.usedParts ?? [], normalized.usedParts ?? [], `Réparation ${repair.serviceNumber}`, now);
        const servicePayments = updatePaymentHistory(get().servicePayments, existing, normalized, "repair", normalized.deposit, now);
        set((s) => ({
          repairs: s.repairs.some((x) => x.id === normalized.id) ? s.repairs.map((x) => x.id === normalized.id ? normalized : x) : [normalized, ...s.repairs],
          spareParts: stock.spareParts,
          movements: [...stock.movements, ...s.movements],
          servicePayments,
        }));
        stock.spareParts.filter((part) => stock.movements.some((movement) => movement.productId === part.id))
          .forEach((part) => syncDb("upsertSparePart", part));
        stock.movements.forEach((movement) => syncDb("addMovement", movement));
        syncDb("upsertRepair", normalized);
        syncDb("setServicePayments", servicePayments);
        stock.spareParts.filter((part) => part.stock <= part.minStock)
          .forEach((part) => pushNotice("warning", "Stock pièce bas", `${part.name} — ${part.stock} restant(s)`));
        if (!existing) pushNotice("info", "Nouvelle réparation", `${repair.serviceNumber} — ${repair.customerName} (${repair.deviceModel})`);
        else if (repair.status === "completed" && existing.status !== "completed") pushNotice("success", "Réparation terminée", `${repair.serviceNumber} — ${repair.customerName}`);
        else if (repair.status === "delivered" && existing.status !== "delivered") pushNotice("success", "Appareil livré", `${repair.serviceNumber} — ${repair.customerName}`);
      },
      removeRepair: (id) => {
        const existing = get().repairs.find((repair) => repair.id === id);
        if (!existing) return;
        const now = new Date().toISOString();
        const stock = reconcileServiceParts(get().spareParts, existing.usedParts ?? [], [], `Suppression réparation ${existing.serviceNumber}`, now);
        const servicePayments = get().servicePayments.filter((payment) => !(payment.serviceKind === "repair" && payment.serviceId === id));
        set((s) => ({ repairs: s.repairs.filter((r) => r.id !== id), spareParts: stock.spareParts, movements: [...stock.movements, ...s.movements], servicePayments }));
        stock.spareParts.filter((part) => stock.movements.some((movement) => movement.productId === part.id)).forEach((part) => syncDb("upsertSparePart", part));
        stock.movements.forEach((movement) => syncDb("addMovement", movement));
        syncDb("removeRepair", id);
        syncDb("setServicePayments", servicePayments);
      },

      upsertFlashService: (service) => {
        const existing = get().flashServices.find((x) => x.id === service.id);
        const now = new Date().toISOString();
        const total = flashTotal(service);
        if (service.paid < 0 || toMinor(service.paid) > toMinor(total)) {
          throw new Error("Le montant encaissé doit être compris entre zéro et le total du service.");
        }
        const normalized: FlashService = { ...service, remaining: serviceRemaining(total, service.paid), paymentsTracked: true };
        const stock = reconcileServiceParts(get().spareParts, existing?.usedParts ?? [], normalized.usedParts ?? [], `Service ${service.serviceNumber}`, now);
        const servicePayments = updatePaymentHistory(get().servicePayments, existing, normalized, "flash", normalized.paid, now);
        set((s) => ({
          flashServices: s.flashServices.some((x) => x.id === normalized.id) ? s.flashServices.map((x) => x.id === normalized.id ? normalized : x) : [normalized, ...s.flashServices],
          spareParts: stock.spareParts,
          movements: [...stock.movements, ...s.movements],
          servicePayments,
        }));
        stock.spareParts.filter((part) => stock.movements.some((movement) => movement.productId === part.id)).forEach((part) => syncDb("upsertSparePart", part));
        stock.movements.forEach((movement) => syncDb("addMovement", movement));
        syncDb("upsertFlashService", normalized);
        syncDb("setServicePayments", servicePayments);
        if (!existing) pushNotice("info", "Nouveau service Flash/Décodage", `${service.serviceNumber} — ${service.customerName} (${service.deviceModel})`);
        else if (service.status === "completed" && existing.status !== "completed") pushNotice("success", "Service terminé", `${service.serviceNumber} — ${service.customerName}`);
      },
      removeFlashService: (id) => {
        const existing = get().flashServices.find((service) => service.id === id);
        if (!existing) return;
        const now = new Date().toISOString();
        const stock = reconcileServiceParts(get().spareParts, existing.usedParts ?? [], [], `Suppression service ${existing.serviceNumber}`, now);
        const servicePayments = get().servicePayments.filter((payment) => !(payment.serviceKind === "flash" && payment.serviceId === id));
        set((s) => ({ flashServices: s.flashServices.filter((f) => f.id !== id), spareParts: stock.spareParts, movements: [...stock.movements, ...s.movements], servicePayments }));
        stock.spareParts.filter((part) => stock.movements.some((movement) => movement.productId === part.id)).forEach((part) => syncDb("upsertSparePart", part));
        stock.movements.forEach((movement) => syncDb("addMovement", movement));
        syncDb("removeFlashService", id);
        syncDb("setServicePayments", servicePayments);
      },

      markSeeded: () => { set({ seeded: true }); syncDb("markSeeded"); },
      markSetupCompleted: () => { set({ setupCompleted: true }); syncDb("markSetupCompleted"); },
      resetAll: () => {
        set({ users: [], categories: [], products: [], customers: [], suppliers: [], sales: [], movements: [], expenses: [], license: null, settings: defaultSettings, auditLogs: [], heldSales: [], spareParts: [], repairs: [], flashServices: [], servicePayments: [], seeded: false, setupCompleted: false });
        syncDb("resetAll");
      },
    }),
    {
      name: "managbyte-db-v1",
      storage: createJSONStorage(isElectron ? noopStorage : () => localStorage),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          ...saved,
          settings: { ...defaultSettings, ...(saved.settings ?? {}), language: "fr" },
          servicePayments: saved.servicePayments ?? [],
        };
      },
    },
  ),
);

/* ─────────────────────── Utils ─────────────────────── */

export function formatMoney(v: number, currency = "DZD") {
  const safe = Number.isFinite(v) ? v : 0;
  return `${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(safe)} ${currency}`;
}

export function nextInvoiceNumber(existing: Sale[]) {
  const today = new Date();
  const yyyymmdd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  const prefix = `REC-${yyyymmdd}-`;
  const nums = existing.filter((s) => s.invoiceNumber.startsWith(prefix)).map((s) => parseInt(s.invoiceNumber.slice(prefix.length), 10)).filter((n) => !Number.isNaN(n));
  return `${prefix}${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, "0")}`;
}

export function nextRepairNumber(existing: Repair[]) {
  const today = new Date();
  const yyyymmdd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  const prefix = `REP-${yyyymmdd}-`;
  const nums = existing.filter((r) => r.serviceNumber.startsWith(prefix)).map((r) => parseInt(r.serviceNumber.slice(prefix.length), 10)).filter((n) => !Number.isNaN(n));
  return `${prefix}${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, "0")}`;
}

export function nextFlashNumber(existing: FlashService[]) {
  const today = new Date();
  const yyyymmdd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  const prefix = `FLS-${yyyymmdd}-`;
  const nums = existing.filter((f) => f.serviceNumber.startsWith(prefix)).map((f) => parseInt(f.serviceNumber.slice(prefix.length), 10)).filter((n) => !Number.isNaN(n));
  return `${prefix}${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, "0")}`;
}
