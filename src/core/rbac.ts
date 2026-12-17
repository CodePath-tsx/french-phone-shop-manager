/**
 * Dynamic RBAC. The canonical list of permissions the app knows about; roles
 * are user-defined at runtime and stored in the DB (roles + role_permissions).
 * Every IPC handler MUST call `assertPermission(session, perm)` before doing
 * work — the UI hides menus but the backend is what actually enforces.
 */
import { PermissionError } from "./errors";

export const PERMISSIONS = {
  "pos.use": "استخدام نقطة البيع",
  "sales.view": "عرض المبيعات",
  "sales.refund": "إرجاع المبيعات",
  "sales.discount": "تطبيق خصومات",
  "products.view": "عرض المنتجات",
  "products.create": "إضافة منتجات",
  "products.update": "تعديل المنتجات",
  "products.delete": "حذف المنتجات",
  "categories.manage": "إدارة الفئات",
  "stock.view": "عرض المخزون",
  "stock.adjust": "تعديل المخزون",
  "stock.transfer": "تحويل مخزون بين الفروع",
  "movements.view": "عرض حركات المخزون",
  "customers.view": "عرض العملاء",
  "customers.manage": "إدارة العملاء",
  "suppliers.view": "عرض الموردين",
  "suppliers.manage": "إدارة الموردين",
  "expenses.view": "عرض المصاريف",
  "expenses.manage": "إدارة المصاريف",
  "reports.view": "عرض التقارير",
  "reports.export": "تصدير التقارير",
  "users.manage": "إدارة المستخدمين",
  "roles.manage": "إدارة الأدوار والصلاحيات",
  "settings.manage": "إدارة الإعدادات",
  "license.manage": "إدارة الترخيص",
  "backup.manage": "النسخ الاحتياطي والاستعادة",
  "audit.view": "عرض سجل التدقيق",
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

/** Preset roles seeded on first boot; users can create more from the UI. */
export const PRESET_ROLES: { name: string; description: string; permissions: Permission[] }[] = [
  { name: "Administrator", description: "صلاحيات كاملة", permissions: ALL_PERMISSIONS },
  { name: "Manager", description: "إدارة يومية",
    permissions: ALL_PERMISSIONS.filter((p) =>
      !["users.manage","roles.manage","license.manage","audit.view"].includes(p)) },
  { name: "Cashier", description: "نقطة البيع فقط",
    permissions: ["pos.use","sales.view","customers.view","customers.manage","products.view"] },
  { name: "Warehouse", description: "المخزون",
    permissions: ["products.view","stock.view","stock.adjust","stock.transfer","movements.view","suppliers.view"] },
  { name: "Supervisor", description: "إشراف",
    permissions: ["pos.use","sales.view","sales.refund","sales.discount","products.view","stock.view","movements.view","reports.view","customers.view"] },
  { name: "Accountant", description: "المحاسبة",
    permissions: ["sales.view","expenses.view","expenses.manage","reports.view","reports.export","customers.view","suppliers.view"] },
];

export interface SessionLike { role?: string; permissions?: readonly Permission[]; }

export function hasPerm(session: SessionLike | null | undefined, perm: Permission): boolean {
  if (!session?.permissions) return false;
  return session.permissions.includes(perm);
}

export function assertPermission(session: SessionLike | null | undefined, perm: Permission): void {
  if (!hasPerm(session, perm)) throw new PermissionError(perm);
}
