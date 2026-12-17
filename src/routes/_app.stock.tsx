import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Package, DollarSign, Tag, AlertTriangle, XCircle, ArrowDown, ArrowUp, Settings2, Scissors } from "lucide-react";
import { toast } from "sonner";
import { useMBStore, formatMoney } from "@/lib/mb-store";
import { PageBody, PageHeader } from "@/components/app-shell";
import { useAuthStore } from "@/lib/auth";

export const Route = createFileRoute("/_app/stock")({ component: StockPage });

function StockPage() {
  const products   = useMBStore((s) => s.products);
  const spareParts = useMBStore((s) => s.spareParts);
  const upsertProduct = useMBStore((s) => s.upsertProduct);
  const addMovement   = useMBStore((s) => s.addMovement);
  const session       = useAuthStore((s) => s.session);
  const currency      = useMBStore((s) => s.settings.currency);
  const [q, setQ]     = useState("");
  const [view, setView] = useState<"products" | "spareParts">("products");
  const [adjustFor, setAdjustFor] = useState<{ productId: string; type: "in" | "out" | "adj" } | null>(null);
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState("");

  const stats = useMemo(() => ({
    total: products.length,
    stockValue: products.reduce((a, p) => a + p.cost * p.stock, 0),
    retailValue: products.reduce((a, p) => a + p.price * p.stock, 0),
    low: products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length,
    out: products.filter((p) => p.stock <= 0).length,
    // Spare parts stats
    spareTotal: spareParts.length,
    spareValue: spareParts.reduce((a, p) => a + p.costPrice * p.stock, 0),
    spareLow: spareParts.filter((p) => p.stock > 0 && p.stock <= p.minStock).length,
    spareOut: spareParts.filter((p) => p.stock <= 0).length,
  }), [products, spareParts]);

  const filtered = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.sku.toLowerCase().includes(q.toLowerCase()));

  const submitAdjust = () => {
    if (!adjustFor) return;
    const p = products.find((x) => x.id === adjustFor.productId);
    if (!p) return;
    const before = p.stock;
    const after = adjustFor.type === "in" ? before + amount : adjustFor.type === "out" ? before - amount : amount;
    upsertProduct({ ...p, stock: after });
    addMovement({
      id: crypto.randomUUID(),
      productId: p.id, productName: p.name,
      type: adjustFor.type,
      quantity: Math.abs(after - before),
      before, after, reason,
      userId: session?.userId ?? "unknown",
      createdAt: new Date().toISOString(),
    });
    toast.success("تم تحديث المخزون");
    setAdjustFor(null); setAmount(1); setReason("");
  };

  return (
    <PageBody>
      <PageHeader title="إدارة المخزون" description="متابعة ومراقبة مستويات المخزون — المنتجات وقطع الغيار" />

      {/* ── KPI Row 1: Products ── */}
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5"><Package className="h-3.5 w-3.5" /> المنتجات</p>
        <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
          <StatCard icon={Package}        color="bg-info/10 text-info"            title="إجمالي المنتجات"   value={String(stats.total)} />
          <StatCard icon={DollarSign}     color="bg-success/10 text-success"      title="قيمة المخزون (التكلفة)"  value={formatMoney(stats.stockValue, currency)}  sub="بسعر الشراء" />
          <StatCard icon={Tag}            color="bg-primary/10 text-primary"      title="قيمة البيع"         value={formatMoney(stats.retailValue, currency)} sub="بسعر البيع" />
          <StatCard icon={AlertTriangle}  color="bg-warning/15 text-warning"      title="مخزون منخفض"        value={String(stats.low)}   sub="دون الحد الأدنى" />
          <StatCard icon={XCircle}        color="bg-destructive/10 text-destructive" title="نفد المخزون"     value={String(stats.out)}   sub="يستوجب تدخلاً" />
        </div>
      </div>

      {/* ── KPI Row 2: Spare Parts ── */}
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5"><Scissors className="h-3.5 w-3.5" /> قطع الغيار</p>
        <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
          <StatCard icon={Scissors}      color="bg-info/10 text-info"               title="إجمالي القطع"        value={String(stats.spareTotal)} />
          <StatCard icon={DollarSign}    color="bg-success/10 text-success"         title="قيمة قطع الغيار"    value={formatMoney(stats.spareValue, currency)} sub="بسعر الشراء" />
          <StatCard icon={AlertTriangle} color="bg-warning/15 text-warning"         title="قطع منخفضة"          value={String(stats.spareLow)} sub="دون الحد الأدنى" />
          <StatCard icon={XCircle}       color="bg-destructive/10 text-destructive" title="قطع نفدت"             value={String(stats.spareOut)} sub="المخزون = 0" />
        </div>
      </div>

      {/* ── View toggle + Search ── */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border bg-card p-1 gap-1">
          <button onClick={() => setView("products")} className={`flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold ${view === "products" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
            <Package className="h-4 w-4" /> المنتجات
          </button>
          <button onClick={() => setView("spareParts")} className={`flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold ${view === "spareParts" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
            <Scissors className="h-4 w-4" /> قطع الغيار
          </button>
        </div>
        <div className="flex-1 min-w-[200px]">
          <input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={view === "products" ? "البحث بالاسم أو SKU..." : "البحث في قطع الغيار..."}
            className="w-full rounded-xl border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </div>
      </div>

      {/* ── Products table ── */}
      {view === "products" && (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
          {products.length === 0 && (
            <div className="p-12 text-center text-muted-foreground">
              <Package className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-semibold">لا توجد منتجات</p>
              <p className="text-xs mt-1">أضف منتجات من صفحة <span className="text-primary font-medium">المنتجات</span></p>
            </div>
          )}
          {products.length > 0 && (
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="p-4 text-right">المنتج</th>
                  <th className="p-4 text-right">الكمية المتاحة</th>
                  <th className="p-4 text-right">قيمة المخزون</th>
                  <th className="p-4 text-right">الحالة</th>
                  <th className="p-4 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/20">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        {p.image ? <img src={p.image} className="h-12 w-12 rounded-xl object-cover" /> : <div className="h-12 w-12 rounded-xl bg-muted" />}
                        <div><p className="font-bold">{p.name}</p><p className="text-xs font-mono text-muted-foreground">SKU: {p.sku}</p></div>
                      </div>
                    </td>
                    <td className="p-4"><p className="text-2xl font-extrabold">{p.stock} <span className="text-xs text-muted-foreground">قطعة</span></p><p className="text-xs text-muted-foreground">الحد الأدنى: {p.minStock}</p></td>
                    <td className="p-4"><p className="font-bold">{formatMoney(p.cost * p.stock, currency)}</p><p className="text-xs text-muted-foreground">{formatMoney(p.cost, currency)} / قطعة</p></td>
                    <td className="p-4">
                      {p.stock <= 0 ? <span className="rounded-full bg-destructive/10 text-destructive px-3 py-1 text-xs font-semibold">نفد المخزون</span> :
                       p.stock <= p.minStock ? <span className="rounded-full bg-warning/20 text-warning px-3 py-1 text-xs font-semibold">مخزون منخفض</span> :
                       <span className="rounded-full bg-success/15 text-success px-3 py-1 text-xs font-semibold">✓ مخزون كافٍ</span>}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1">
                        <button title="زيادة" onClick={() => setAdjustFor({ productId: p.id, type: "in" })} className="grid h-8 w-8 place-items-center rounded-lg text-success hover:bg-success/10"><ArrowDown className="h-4 w-4" /></button>
                        <button title="نقصان" onClick={() => setAdjustFor({ productId: p.id, type: "out" })} className="grid h-8 w-8 place-items-center rounded-lg text-warning hover:bg-warning/10"><ArrowUp className="h-4 w-4" /></button>
                        <button title="جرد" onClick={() => setAdjustFor({ productId: p.id, type: "adj" })} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-accent"><Settings2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && products.length > 0 && (
                  <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">لا توجد نتائج للبحث</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Spare Parts table ── */}
      {view === "spareParts" && (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
          {spareParts.length === 0 && (
            <div className="p-12 text-center text-muted-foreground">
              <Scissors className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-semibold">لا توجد قطع غيار</p>
              <p className="text-xs mt-1">أضف قطع الغيار من صفحة <span className="text-primary font-medium">قطع الغيار</span></p>
            </div>
          )}
          {spareParts.length > 0 && (
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="p-4 text-right">القطعة</th>
                  <th className="p-4 text-right">الكمية المتاحة</th>
                  <th className="p-4 text-right">قيمة المخزون</th>
                  <th className="p-4 text-right">الحالة</th>
                  <th className="p-4 text-right">الموقع</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {spareParts.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).map((p) => (
                  <tr key={p.id} className="hover:bg-muted/20">
                    <td className="p-4">
                      <p className="font-bold">{p.name}</p>
                      {p.reference && <p className="text-xs font-mono text-muted-foreground">Réf: {p.reference}</p>}
                      {p.brand && <p className="text-xs text-muted-foreground">{p.brand}</p>}
                    </td>
                    <td className="p-4"><p className="text-2xl font-extrabold">{p.stock} <span className="text-xs text-muted-foreground">قطعة</span></p><p className="text-xs text-muted-foreground">الحد الأدنى: {p.minStock}</p></td>
                    <td className="p-4"><p className="font-bold">{formatMoney(p.costPrice * p.stock, currency)}</p><p className="text-xs text-muted-foreground">{formatMoney(p.costPrice, currency)} / قطعة</p></td>
                    <td className="p-4">
                      {p.stock <= 0 ? <span className="rounded-full bg-destructive/10 text-destructive px-3 py-1 text-xs font-semibold">نفد المخزون</span> :
                       p.stock <= p.minStock ? <span className="rounded-full bg-warning/20 text-warning px-3 py-1 text-xs font-semibold">مخزون منخفض</span> :
                       <span className="rounded-full bg-success/15 text-success px-3 py-1 text-xs font-semibold">✓ متوفر</span>}
                    </td>
                    <td className="p-4 text-xs text-muted-foreground">{p.location ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {adjustFor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => setAdjustFor(null)}>
          <div className="w-full max-w-md rounded-2xl bg-card p-5" onClick={(e) => e.stopPropagation()} dir="rtl">
            <h2 className="text-lg font-bold mb-1">{adjustFor.type === "in" ? "زيادة مخزون" : adjustFor.type === "out" ? "نقصان مخزون" : "جرد"}</h2>
            <p className="text-xs text-muted-foreground mb-4">{products.find((p) => p.id === adjustFor.productId)?.name}</p>
            <label className="block mb-3"><span className="text-xs">{adjustFor.type === "adj" ? "الكمية الفعلية" : "الكمية"}</span><input type="number" value={amount} onChange={(e) => setAmount(+e.target.value)} className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm" /></label>
            <label className="block mb-4"><span className="text-xs">السبب</span><input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm" /></label>
            <div className="flex justify-end gap-2">
              <button onClick={() => setAdjustFor(null)} className="rounded-xl border px-4 py-2 text-sm">إلغاء</button>
              <button onClick={submitAdjust} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">تأكيد</button>
            </div>
          </div>
        </div>
      )}
    </PageBody>
  );
}

function StatCard({ icon: Icon, color, title, value, sub }: { icon: React.ComponentType<{className?:string}>; color: string; title: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-card">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">{title}</p>
          <p className="mt-2 text-2xl font-extrabold truncate">{value}</p>
          {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></div>
      </div>
    </div>
  );
}
