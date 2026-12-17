import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Eye, Printer, Plus, RotateCcw, Wrench, Zap, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useMBStore, formatMoney, type Sale, REPAIR_STATUS_LABELS, FLASH_STATUS_LABELS, FLASH_TYPE_LABELS } from "@/lib/mb-store";
import { PageBody, PageHeader } from "@/components/app-shell";
import { Link } from "@tanstack/react-router";
import { printSaleReceipt, printServiceReceipt } from "@/lib/print";

export const Route = createFileRoute("/_app/sales")({ component: SalesPage });

type MainTab = "pos" | "repairs" | "flash";

function SalesPage() {
  const sales       = useMBStore((s) => s.sales);
  const repairs     = useMBStore((s) => s.repairs);
  const flash       = useMBStore((s) => s.flashServices);
  const currency    = useMBStore((s) => s.settings.currency);
  const settings    = useMBStore((s) => s.settings);
  const users       = useMBStore((s) => s.users);
  const updateSale  = useMBStore((s) => s.updateSale);

  const [tab, setTab]    = useState<MainTab>("pos");
  const [q, setQ]        = useState("");
  const [status, setStatus] = useState("all");
  const [range, setRange]   = useState("30d");
  const [viewing, setViewing] = useState<Sale | null>(null);

  /* ─── POS sales filter ─── */
  const filteredSales = useMemo(() => {
    const now = Date.now();
    const days: Record<string, number> = { today: 1, "7d": 7, "30d": 30, month: 31, all: 99999 };
    const limit = now - days[range] * 86400000;
    return sales.filter((s) => {
      if (status !== "all" && s.status !== status) return false;
      if (new Date(s.createdAt).getTime() < limit) return false;
      if (q && !s.invoiceNumber.toLowerCase().includes(q.toLowerCase()) && !s.customerName.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [sales, q, status, range]);

  /* ─── Repairs filter ─── */
  const filteredRepairs = useMemo(() => {
    const now = Date.now();
    const days: Record<string, number> = { today: 1, "7d": 7, "30d": 30, month: 31, all: 99999 };
    const limit = now - days[range] * 86400000;
    return repairs.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (new Date(r.createdAt).getTime() < limit) return false;
      if (q && ![r.serviceNumber, r.customerName, r.customerPhone ?? "", r.deviceModel].some((f) => f.toLowerCase().includes(q.toLowerCase()))) return false;
      return true;
    });
  }, [repairs, q, status, range]);

  /* ─── Flash filter ─── */
  const filteredFlash = useMemo(() => {
    const now = Date.now();
    const days: Record<string, number> = { today: 1, "7d": 7, "30d": 30, month: 31, all: 99999 };
    const limit = now - days[range] * 86400000;
    return flash.filter((f) => {
      if (status !== "all" && f.status !== status) return false;
      if (new Date(f.createdAt).getTime() < limit) return false;
      if (q && ![f.serviceNumber, f.customerName, f.customerPhone ?? "", f.deviceModel, f.imei ?? ""].some((x) => x.toLowerCase().includes(q.toLowerCase()))) return false;
      return true;
    });
  }, [flash, q, status, range]);

  const refund = (id: string) => {
    const s = sales.find((x) => x.id === id);
    if (!s) return;
    if (!confirm("تأكيد إرجاع الفاتورة؟")) return;
    updateSale({ ...s, status: "refunded" });
    toast.success("تم الإرجاع");
  };

  const reprint = (sale: Sale) => {
    const cashier = users.find((u) => u.id === sale.cashierId)?.displayName ?? "—";
    printSaleReceipt(sale, settings, cashier).catch(() => toast.error("فشل الطباعة"));
  };

  const reprintRepair = async (r: typeof repairs[0]) => {
    await printServiceReceipt({
      serviceNumber: r.serviceNumber, serviceKind: "repair",
      customerName: r.customerName, customerPhone: r.customerPhone,
      deviceModel: r.deviceModel, deviceType: r.deviceType,
      fault: r.fault, price: r.repairPrice + r.laborCost, paid: r.deposit, remaining: r.remaining,
      laborCost: r.laborCost, technician: r.technician, status: REPAIR_STATUS_LABELS[r.status],
      notes: r.notes, company: settings, createdAt: r.createdAt,
    });
  };

  const reprintFlash = async (f: typeof flash[0]) => {
    await printServiceReceipt({
      serviceNumber: f.serviceNumber, serviceKind: "flash",
      customerName: f.customerName, customerPhone: f.customerPhone,
      deviceModel: f.deviceModel, brand: f.brand, imei: f.imei,
      serviceTypeLabel: FLASH_TYPE_LABELS[f.serviceType],
      price: f.price, paid: f.paid, remaining: f.remaining,
      technician: f.technician, status: FLASH_STATUS_LABELS[f.status],
      notes: f.notes, company: settings, createdAt: f.createdAt,
    });
  };

  const tabs: { key: MainTab; label: string; icon: React.ComponentType<{className?:string}>; count: number }[] = [
    { key: "pos",     label: "Ventes POS",       icon: ShoppingCart, count: filteredSales.length },
    { key: "repairs", label: "Réparations",       icon: Wrench,       count: filteredRepairs.length },
    { key: "flash",   label: "Flash / Décodage",  icon: Zap,          count: filteredFlash.length },
  ];

  /* Status options by tab */
  const statusOptions: Record<MainTab, { value: string; label: string }[]> = {
    pos: [
      { value: "all", label: "All Status" },
      { value: "completed", label: "Completed" },
      { value: "refunded", label: "Refunded" },
      { value: "cancelled", label: "Cancelled" },
    ],
    repairs: [
      { value: "all", label: "Tous" },
      ...Object.entries(REPAIR_STATUS_LABELS).map(([k, v]) => ({ value: k, label: v })),
    ],
    flash: [
      { value: "all", label: "Tous" },
      ...Object.entries(FLASH_STATUS_LABELS).map(([k, v]) => ({ value: k, label: v })),
    ],
  };

  return (
    <PageBody>
      <PageHeader
        title="Historique — Ventes & Services"
        description="Toutes les transactions : POS, réparations, flash & décodage"
        actions={
          <Link to="/pos" className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-primary hover:bg-primary-hover">
            <Plus className="h-4 w-4" /> Nouvelle vente
          </Link>
        }
      />

      {/* Tab bar */}
      <div className="flex gap-1 rounded-2xl border bg-card p-1 shadow-card w-full sm:w-auto sm:inline-flex">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setStatus("all"); }}
              className={`flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                tab === t.key ? "bg-primary text-primary-foreground shadow" : "hover:bg-accent"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{t.label}</span>
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${tab === t.key ? "bg-white/20" : "bg-muted"}`}>
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border bg-card p-4 shadow-card">
        <div className="grid gap-3 md:grid-cols-4">
          <input
            value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher..."
            className="rounded-xl border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring md:col-span-2"
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border bg-background px-3 py-2.5 text-sm outline-none">
            {statusOptions[tab].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <div className="flex gap-1">
            {[["today","Auj."],["7d","7j"],["30d","30j"],["all","Tout"]].map(([v,l]) => (
              <button key={v} onClick={() => setRange(v)} className={`flex-1 rounded-xl px-2 py-2 text-xs font-semibold ${range===v ? "bg-primary text-primary-foreground" : "border hover:bg-accent"}`}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── POS Sales table ─── */}
      {tab === "pos" && (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
          <div className="border-b p-4 text-sm flex items-center justify-between">
            <span>Affichage <span className="font-bold">{filteredSales.length}</span> ventes</span>
            <span className="text-muted-foreground text-xs">Total: <span className="font-bold text-foreground">{formatMoney(filteredSales.filter(s=>s.status==="completed").reduce((a,s)=>a+s.total,0), currency)}</span></span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="p-4 text-right">Facture</th>
                  <th className="p-4 text-right">Date</th>
                  <th className="p-4 text-right">Client</th>
                  <th className="p-4 text-right">Articles</th>
                  <th className="p-4 text-right">Mode</th>
                  <th className="p-4 text-right">Total</th>
                  <th className="p-4 text-right">Statut</th>
                  <th className="p-4 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredSales.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/20">
                    <td className="p-4 font-mono font-semibold text-primary">{s.invoiceNumber}</td>
                    <td className="p-4"><p>{s.createdAt.slice(0, 10)}</p><p className="text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleTimeString("fr-DZ",{hour:"2-digit",minute:"2-digit"})}</p></td>
                    <td className="p-4">{s.customerName}</td>
                    <td className="p-4"><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">{s.items.length} art.</span></td>
                    <td className="p-4 capitalize">{s.payment}</td>
                    <td className="p-4 font-bold">{formatMoney(s.total, currency)}</td>
                    <td className="p-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        s.status === "completed" ? "bg-success/15 text-success" :
                        s.status === "refunded" ? "bg-destructive/10 text-destructive" :
                        "bg-muted text-muted-foreground"
                      }`}>{s.status}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => setViewing(s)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-accent" title="Voir"><Eye className="h-4 w-4" /></button>
                        <button onClick={() => reprint(s)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-accent" title="Imprimer"><Printer className="h-4 w-4" /></button>
                        {s.status === "completed" && (
                          <button onClick={() => refund(s.id)} className="grid h-8 w-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10"><RotateCcw className="h-4 w-4" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSales.length === 0 && <tr><td colSpan={8} className="p-12 text-center text-muted-foreground">Aucune vente</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Repairs table ─── */}
      {tab === "repairs" && (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
          <div className="border-b p-4 text-sm flex items-center justify-between">
            <span><span className="font-bold">{filteredRepairs.length}</span> réparation(s)</span>
            <div className="text-xs text-muted-foreground flex gap-4">
              <span>Reçu: <span className="font-bold text-success">{formatMoney(filteredRepairs.reduce((a,r)=>a+r.deposit,0),currency)}</span></span>
              <span>Reste: <span className="font-bold text-destructive">{formatMoney(filteredRepairs.reduce((a,r)=>a+r.remaining,0),currency)}</span></span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {["N° Service","Date","Client","Tél","Modèle","Type","Panne","Prix Total","Versement","Reste","Pièces","Technicien","Statut",""].map(h=>(
                    <th key={h} className="p-3 text-right whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredRepairs.length === 0
                  ? <tr><td colSpan={14} className="p-12 text-center text-muted-foreground">Aucune réparation</td></tr>
                  : filteredRepairs.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/20">
                      <td className="p-3 font-mono text-xs font-bold text-primary whitespace-nowrap">{r.serviceNumber}</td>
                      <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(r.createdAt).toLocaleDateString("fr-DZ")}</td>
                      <td className="p-3 font-semibold whitespace-nowrap">{r.customerName}</td>
                      <td className="p-3 text-xs">{r.customerPhone ?? "—"}</td>
                      <td className="p-3 whitespace-nowrap">{r.deviceModel}</td>
                      <td className="p-3 text-xs">{r.deviceType}</td>
                      <td className="p-3 max-w-[120px] truncate text-xs">{r.fault}</td>
                      <td className="p-3 text-right font-bold">{formatMoney(r.repairPrice + r.laborCost, currency)}</td>
                      <td className="p-3 text-right text-success font-semibold">{formatMoney(r.deposit, currency)}</td>
                      <td className={`p-3 text-right font-bold ${r.remaining > 0 ? "text-destructive" : "text-success"}`}>{formatMoney(r.remaining, currency)}</td>
                      <td className="p-3 text-center text-xs">
                        {r.usedParts?.length ? <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-bold">{r.usedParts.length} pcs</span> : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="p-3 text-xs">{r.technician ?? "—"}</td>
                      <td className="p-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          r.status === "pending" ? "bg-warning/15 text-warning" :
                          r.status === "in_progress" ? "bg-info/15 text-info" :
                          r.status === "completed" || r.status === "delivered" ? "bg-success/15 text-success" :
                          "bg-destructive/15 text-destructive"
                        }`}>{REPAIR_STATUS_LABELS[r.status]}</span>
                      </td>
                      <td className="p-3">
                        <button onClick={() => reprintRepair(r)} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-info/10 text-muted-foreground hover:text-info"><Printer className="h-3.5 w-3.5" /></button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Flash / Décodage table ─── */}
      {tab === "flash" && (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
          <div className="border-b p-4 text-sm flex items-center justify-between">
            <span><span className="font-bold">{filteredFlash.length}</span> service(s)</span>
            <div className="text-xs text-muted-foreground flex gap-4">
              <span>Encaissé: <span className="font-bold text-success">{formatMoney(filteredFlash.reduce((a,f)=>a+f.paid,0),currency)}</span></span>
              <span>Reste: <span className="font-bold text-destructive">{formatMoney(filteredFlash.reduce((a,f)=>a+f.remaining,0),currency)}</span></span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {["N° Service","Date","Client","Téléphone","Modèle","Marque","IMEI","Type","Prix","Payé","Reste","Technicien","Statut",""].map(h=>(
                    <th key={h} className="p-3 text-right whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredFlash.length === 0
                  ? <tr><td colSpan={14} className="p-12 text-center text-muted-foreground">Aucun service flash / décodage</td></tr>
                  : filteredFlash.map((f) => (
                    <tr key={f.id} className="hover:bg-muted/20">
                      <td className="p-3 font-mono text-xs font-bold text-primary whitespace-nowrap">{f.serviceNumber}</td>
                      <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(f.createdAt).toLocaleDateString("fr-DZ")}</td>
                      <td className="p-3 font-semibold whitespace-nowrap">{f.customerName}</td>
                      <td className="p-3 text-xs">{f.customerPhone ?? "—"}</td>
                      <td className="p-3 whitespace-nowrap">{f.deviceModel}</td>
                      <td className="p-3 text-xs">{f.brand ?? "—"}</td>
                      <td className="p-3 font-mono text-xs">{f.imei ?? "—"}</td>
                      <td className="p-3">
                        <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-bold">{FLASH_TYPE_LABELS[f.serviceType]}</span>
                      </td>
                      <td className="p-3 text-right font-bold">{formatMoney(f.price, currency)}</td>
                      <td className="p-3 text-right text-success font-semibold">{formatMoney(f.paid, currency)}</td>
                      <td className={`p-3 text-right font-bold ${f.remaining > 0 ? "text-destructive" : "text-success"}`}>{formatMoney(f.remaining, currency)}</td>
                      <td className="p-3 text-xs">{f.technician ?? "—"}</td>
                      <td className="p-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          f.status === "pending" ? "bg-warning/15 text-warning" :
                          f.status === "in_progress" ? "bg-info/15 text-info" :
                          f.status === "completed" ? "bg-success/15 text-success" :
                          "bg-destructive/15 text-destructive"
                        }`}>{FLASH_STATUS_LABELS[f.status]}</span>
                      </td>
                      <td className="p-3">
                        <button onClick={() => reprintFlash(f)} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-info/10 text-muted-foreground hover:text-info"><Printer className="h-3.5 w-3.5" /></button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* POS sale detail modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => setViewing(null)}>
          <div className="w-full max-w-lg rounded-2xl bg-card shadow-elevated" onClick={(e) => e.stopPropagation()} dir="rtl">
            <div className="flex items-center justify-between border-b p-4">
              <h2 className="text-lg font-bold">فاتورة {viewing.invoiceNumber}</h2>
              <button onClick={() => setViewing(null)} className="rounded-lg px-2 py-1 hover:bg-accent">✕</button>
            </div>
            <div className="max-h-[70vh] space-y-3 overflow-y-auto p-5 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">التاريخ</span><span>{new Date(viewing.createdAt).toLocaleString("ar")}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">العميل</span><span>{viewing.customerName}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">الدفع</span><span className="capitalize">{viewing.payment}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">الحالة</span><span>{viewing.status}</span></div>
              <div className="rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-xs"><tr><th className="p-2 text-right">المنتج</th><th className="p-2">الكمية</th><th className="p-2 text-left">المجموع</th></tr></thead>
                  <tbody className="divide-y">
                    {viewing.items.map((it) => (
                      <tr key={it.productId}><td className="p-2">{it.name}</td><td className="p-2 text-center">{it.quantity}</td><td className="p-2 text-left">{formatMoney(it.subtotal, currency)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-between border-t pt-3 font-bold"><span>الإجمالي</span><span>{formatMoney(viewing.total, currency)}</span></div>
            </div>
            <div className="flex justify-end gap-2 border-t p-4">
              <button onClick={() => setViewing(null)} className="rounded-xl border px-4 py-2 text-sm hover:bg-accent">إغلاق</button>
              <button onClick={() => reprint(viewing)} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">طباعة</button>
            </div>
          </div>
        </div>
      )}
    </PageBody>
  );
}
