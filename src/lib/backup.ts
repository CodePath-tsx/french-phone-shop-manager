import { z } from "zod";

const COLLECTIONS = [
  "users", "categories", "products", "customers", "suppliers", "sales",
  "movements", "expenses", "auditLogs", "heldSales", "spareParts", "repairs",
  "flashServices", "servicePayments",
] as const;

const recordWithId = z.object({ id: z.string().min(1) }).passthrough();
const settingsSchema = z.object({
  name: z.string().min(1),
  currency: z.string().min(1),
  taxPct: z.number().finite().min(0).max(100),
  printerSize: z.enum(["58mm", "80mm", "A4"]),
  theme: z.enum(["light", "dark"]),
  timezone: z.string().min(1),
  cashOpeningBalance: z.number().finite().optional(),
}).passthrough();

const snapshotSchema = z.object({
  users: z.array(recordWithId).optional(),
  categories: z.array(recordWithId).optional(),
  products: z.array(recordWithId).optional(),
  customers: z.array(recordWithId).optional(),
  suppliers: z.array(recordWithId).optional(),
  sales: z.array(recordWithId).optional(),
  movements: z.array(recordWithId).optional(),
  expenses: z.array(recordWithId).optional(),
  auditLogs: z.array(recordWithId).optional(),
  heldSales: z.array(recordWithId).optional(),
  spareParts: z.array(recordWithId).optional(),
  repairs: z.array(recordWithId).optional(),
  flashServices: z.array(recordWithId).optional(),
  servicePayments: z.array(recordWithId).optional(),
  license: z.object({ key: z.string() }).passthrough().nullable().optional(),
  settings: settingsSchema.optional(),
  seeded: z.boolean().optional(),
  setupCompleted: z.boolean().optional(),
}).strict();

export type BackupSnapshot = z.infer<typeof snapshotSchema>;

/** Accepts both the original raw export and Zustand's { state, version } wrapper. */
export function parseBackup(input: string): BackupSnapshot {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    throw new Error("Le fichier JSON est illisible ou incomplet.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Ce fichier ne contient pas une sauvegarde LogixStore.");
  }
  const wrapper = parsed as Record<string, unknown>;
  const candidate = wrapper.state ?? wrapper.data ?? parsed;
  const result = snapshotSchema.safeParse(candidate);
  if (!result.success) {
    throw new Error("La structure de la sauvegarde est invalide. Aucune donnée n'a été modifiée.");
  }
  const data = result.data;
  if (!data.settings && !COLLECTIONS.some((key) => data[key] !== undefined)) {
    throw new Error("Aucune donnée LogixStore reconnue dans ce fichier.");
  }
  if (data.settings) {
    data.settings.language = "fr";
    data.settings.cashOpeningBalance ??= 0;
  }
  return data;
}

export function createBackup(snapshot: Record<string, unknown>): string {
  const state: Record<string, unknown> = {};
  for (const key of COLLECTIONS) state[key] = snapshot[key] ?? [];
  state.license = snapshot.license ?? null;
  state.settings = { ...(snapshot.settings as Record<string, unknown>), language: "fr" };
  state.seeded = Boolean(snapshot.seeded);
  state.setupCompleted = Boolean(snapshot.setupCompleted);
  return JSON.stringify({
    application: "LogixStore",
    formatVersion: 2,
    exportedAt: new Date().toISOString(),
    data: state,
  }, null, 2);
}
