import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowUp, ArrowDown, Settings2, ArrowLeftRight, Package, AlertTriangle, DollarSign, Scissors } from "lucide-react";
import { useMBStore, formatMoney, type StockMovement, type Product, type SparePart } from "@/lib/mb-store";
import { PageBody, PageHeader } from "@/components/app-shell";

export const Route = createFileRoute("/_app/stock-movement")({ component: MovementPage });

function getUnit(m: StockMovement, products: Product[], spareParts: SparePart[]): string {
  const prod = products.find((p) => p.id === m.productId);
  if (prod) return "قطعة";
  const part = spareParts.find((p) => p.id === m.productId);
  if (part) return "قطعة غيار";
  return "قطعة";
}

function getItemLabel(m: StockMovement, products: Product[], spareParts: SparePart[]): { name: string; badge?: string } {
  const prod = products.find((p) => p.id === m.productId);
  if (prod) return { name: m.productName };
  const part = spareParts.find((p) => p.id === m.productId);
  if (part) return { name: m.productName, badge: "Pièce" };
  return { name: m.productName };
}

function MovementRow({ m, products, spareParts }: { m: StockMovement; products: Product[]; spareParts: SparePart[] }) {
  const unit  = getUnit(m, products, spareParts);
  const item  = getItemLabel(m, products, spareParts);
  const delta = Math.round((m.after - m.before) * 1000) / 1000;
  const badge = (t: string) => {
    const map: Record<string, string> = {
      in:       "bg-success/15 text-success",
      out:      "bg-warning/20 text-warning",
      adj:      "bg-info/15 text-info",
      transfer: "bg-primary/10 text-primary",
    };
    const Icon = ({ in: ArrowDown, out: ArrowUp, adj: Settings2, transfer: ArrowLeftRight } as Record<string, React.ComponentType<{ className?: string }>>)[t] ?? Settings2;
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase ${map[t] ?? "bg-muted"}`}>
        <Icon className="h-3 w-3" />{t}
      </span>
    );
  };

  return (
    <tr className="hover:bg-muted/20">
      <td className="p-4">
        <p className="font-semibold">
          {new Date(m.createdAt).toLocaleDateString("ar-DZ", { year: "numeric", month: "2-digit", day: "2-digit" })}
        </p>
        <p className="text-xs text-muted-foreground">
          {new Date(m.createdAt).toLocaleTimeString("ar-DZ", { hour: "2-digit", minute: "2-digit" })}
        </p>
      </td>
      <td className="p-4">{badge(m.type)}</td>
      <td className="p-4">
        <p className="font-bold">{item.name}</p>
        {item.badge && <span className="text-[10px] rounded-full bg-info/10 text-info px-1.5 py-0.5 font-semibold">{item.badge}</span>}
        {m.reason && <p className="text-xs text-muted-foreground mt-0.5">{m.reason}</p>}
      </td>
      <td className="p-4">
        <p className={`text-lg font-extrabold ${
          m.type === "in" || m.after > m.before ? "text-success" : m.type === "out" ? "text-warning" : "text-info"
        }`}>
          {delta >= 0 ? "+" : ""}{delta}{" "}
          <span className="text-xs font-normal">{unit}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          قبل: {m.before} {unit} › بعد: {m.after} {unit}
        </p>
      </td>
    </tr>
  );
}

function MovementPage() {
  const movements  = useMBStore((s) => s.movements);
  const products   = useMBStore((s) => s.products);
  const spareParts = useMBStore((s) => s.spareParts);
  const currency   = useMBStore((s) => s.settings.currency);
  const [q, setQ]  = useState("");
  const filtered   = movements.filter((m) => m.productName.toLowerCase().includes(q.toLowerCase()));

  const stockVal  = products.reduce((a, p) => a + p.cost * p.stock, 0);
  const spareVal  = spareParts.reduce((a, p) => a + p.costPrice * p.stock, 0);
  const lowStock  = products.filter((p) => p.stock <= p.minStock && p.active).length;
  const lowSpare  = spareParts.filter((p) => p.stock <= p.minStock).length;
  const outOfStock = products.filter((p) => p.stock <= 0 && p.active).length;

  return (
    <PageBody>
      <PageHeader title="حركة المخزون" description="تتبع كل عملية دخول وخروج وتسوية في المخزون" />

      {/* KPI Summary */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">قيمة المخزون</p>
            <DollarSign className="h-4 w-4 text-primary" />
          </div>
          <p className="text-xl font-extrabold text-primary">{formatMoney(stockVal, currency)}</p>
          <p className="text-xs text-muted-foreground mt-1">{products.filter((p) => p.stock > 0 && p.active).length} منتج في المخزون</p>
        </div>
        <div className={`rounded-2xl border bg-card p-4 shadow-card ${lowStock > 0 || outOfStock > 0 ? "border-warning/40" : ""}`}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">المنتجات</p>
            <AlertTriangle className={`h-4 w-4 ${lowStock > 0 || outOfStock > 0 ? "text-warning" : "text-success"}`} />
          </div>
          <p className={`text-xl font-extrabold ${outOfStock > 0 ? "text-destructive" : lowStock > 0 ? "text-warning" : "text-success"}`}>
            {outOfStock > 0 ? `${outOfStock} نفد` : lowStock > 0 ? `${lowStock} منخفض` : "✅ OK"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">من إجمالي {products.length} منتج</p>
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">قيمة قطع الغيار</p>
            <Scissors className="h-4 w-4 text-info" />
          </div>
          <p className="text-xl font-extrabold text-info">{formatMoney(spareVal, currency)}</p>
          <p className="text-xs text-muted-foreground mt-1">{spareParts.filter((p) => p.stock > 0).length} قطعة في المخزون</p>
        </div>
        <div className={`rounded-2xl border bg-card p-4 shadow-card ${lowSpare > 0 ? "border-warning/40" : ""}`}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">القيمة الإجمالية</p>
            <Package className={`h-4 w-4 ${lowSpare > 0 ? "text-warning" : "text-primary"}`} />
          </div>
          <p className="text-xl font-extrabold text-foreground">{formatMoney(stockVal + spareVal, currency)}</p>
          <p className="text-xs text-muted-foreground mt-1">{lowSpare > 0 ? `${lowSpare} قطعة غيار منخفضة` : "منتجات + قطع غيار"}</p>
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-4 shadow-card">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="البحث في الحركات..."
          className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
      <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
        <div className="border-b p-4 text-sm" dir="rtl">
          عرض <span className="font-bold">{filtered.length}</span> حركة
        </div>
        <table className="w-full text-sm" dir="rtl">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="p-4 text-right">التاريخ والوقت</th>
              <th className="p-4 text-right">النوع</th>
              <th className="p-4 text-right">المنتج</th>
              <th className="p-4 text-right">تفاصيل الكمية</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((m) => (
              <MovementRow key={m.id} m={m} products={products} spareParts={spareParts} />
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={4} className="p-12 text-center text-muted-foreground">لا توجد حركات</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </PageBody>
  );
}
