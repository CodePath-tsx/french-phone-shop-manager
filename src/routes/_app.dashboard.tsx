import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Banknote, Package, Scissors, ShoppingCart, TrendingUp, Users, Wallet, Wrench, Zap } from "lucide-react";
import { formatMoney, useMBStore } from "@/lib/mb-store";
import { buildCashEntries, getFinancialSummary, type FinanceState } from "@/lib/finance";
import { PageBody, PageHeader } from "@/components/app-shell";
import { useAuthStore, hasPermission } from "@/lib/auth";

export const Route = createFileRoute("/_app/dashboard")({ beforeLoad: () => { if (typeof window !== "undefined" && !hasPermission(useAuthStore.getState().session?.role, "reports.view")) throw redirect({ to: "/pos" }); }, component: DashboardPage });

function DashboardPage() {
  const sales = useMBStore((state) => state.sales);
  const products = useMBStore((state) => state.products);
  const expenses = useMBStore((state) => state.expenses);
  const customers = useMBStore((state) => state.customers);
  const repairs = useMBStore((state) => state.repairs);
  const flashServices = useMBStore((state) => state.flashServices);
  const spareParts = useMBStore((state) => state.spareParts);
  const servicePayments = useMBStore((state) => state.servicePayments);
  const settings = useMBStore((state) => state.settings);
  const state: FinanceState = { sales, products, repairs, flashServices, spareParts, expenses, servicePayments, settings };

  const stats = useMemo(() => {
    const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const monthSummary = getFinancialSummary(state, month);
    const todaySummary = getFinancialSummary(state, today);
    const allEntries = buildCashEntries(state);
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(); date.setDate(date.getDate() - (6 - index)); date.setHours(0, 0, 0, 0);
      const next = new Date(date); next.setDate(next.getDate() + 1);
      const entries = allEntries.filter((entry) => new Date(entry.createdAt) >= date && new Date(entry.createdAt) < next);
      return { name: date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" }), encaisse: entries.filter((entry) => entry.amount > 0).reduce((sum, entry) => sum + entry.amount, 0), sorties: entries.filter((entry) => entry.amount < 0).reduce((sum, entry) => sum - entry.amount, 0) };
    });
    const stockValue = products.reduce((sum, product) => sum + product.cost * product.stock, 0) + spareParts.reduce((sum, part) => sum + part.costPrice * part.stock, 0);
    const lowProducts = products.filter((product) => product.active && product.stock <= product.minStock);
    const lowParts = spareParts.filter((part) => part.stock <= part.minStock);
    const pendingRepairs = repairs.filter((repair) => repair.status === "pending" || repair.status === "in_progress").length;
    const pendingFlash = flashServices.filter((service) => service.status === "pending" || service.status === "in_progress").length;
    const manualDebt = customers.filter((customer) => customer.balance > 0).reduce((sum, customer) => sum + customer.balance, 0);
    return { monthSummary, todaySummary, days, stockValue, lowProducts, lowParts, pendingRepairs, pendingFlash, manualDebt };
  }, [sales, products, expenses, customers, repairs, flashServices, spareParts, servicePayments, settings]);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bonjour" : hour < 18 ? "Bon après-midi" : "Bonsoir";

  return <PageBody><PageHeader title={`${greeting}, ${settings.name}`} description={new Date().toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })} actions={<Link to="/cash" className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><Wallet className="h-4 w-4" /> Voir la caisse</Link>} />
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Kpi label="Espèces en caisse" value={formatMoney(stats.monthSummary.cashBalance, settings.currency)} sub="Solde réel toutes périodes" Icon={Banknote} color="text-primary" /><Kpi label="Encaissé aujourd'hui" value={formatMoney(stats.todaySummary.collectedRevenue, settings.currency)} sub={`${stats.todaySummary.sales.length} vente(s)`} Icon={ShoppingCart} color="text-success" /><Kpi label="Bénéfice net du mois" value={formatMoney(stats.monthSummary.netProfit, settings.currency)} sub={`Dépenses : ${formatMoney(stats.monthSummary.totalExpenses, settings.currency)}`} Icon={TrendingUp} color={stats.monthSummary.netProfit >= 0 ? "text-success" : "text-destructive"} /><Kpi label="Restes à encaisser" value={formatMoney(stats.monthSummary.receivables, settings.currency)} sub="Non inclus dans la caisse" Icon={Users} color="text-warning" /></div>
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Kpi label="Réparations encaissées" value={formatMoney(stats.monthSummary.repairCollected, settings.currency)} sub={`${stats.pendingRepairs} en cours / attente`} Icon={Wrench} color="text-warning" /><Kpi label="Flash encaissé" value={formatMoney(stats.monthSummary.flashCollected, settings.currency)} sub={`${stats.pendingFlash} en cours / attente`} Icon={Zap} color="text-info" /><Kpi label="Valeur du stock" value={formatMoney(stats.stockValue, settings.currency)} sub={`${stats.lowProducts.length} produit(s) · ${stats.lowParts.length} pièce(s) bas`} Icon={Package} color="text-info" /><Kpi label="Autres dettes clients" value={formatMoney(stats.manualDebt, settings.currency)} sub="Soldes clients manuels" Icon={Users} color="text-warning" /></div>
    <div className="grid gap-6 lg:grid-cols-3"><div className="rounded-2xl border bg-card p-5 shadow-card lg:col-span-2"><h3 className="mb-4 text-sm font-bold">Encaissements et sorties — 7 derniers jours</h3><ResponsiveContainer width="100%" height={260}><AreaChart data={stats.days}><defs><linearGradient id="cashIn" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.25} /><XAxis dataKey="name" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={60} tickFormatter={(value) => value === 0 ? "0" : `${Math.round(value / 1000)}k`} /><Tooltip formatter={(value) => formatMoney(Number(value), settings.currency)} /><Area type="monotone" dataKey="encaisse" name="Encaissé" stroke="#10b981" fill="url(#cashIn)" strokeWidth={2} /><Area type="monotone" dataKey="sorties" name="Sorties" stroke="#ef4444" fill="none" strokeWidth={2} /></AreaChart></ResponsiveContainer></div>
      <div className="rounded-2xl border bg-card p-5 shadow-card"><div className="mb-3 flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-warning" /><h3 className="text-sm font-bold">Alertes de stock</h3></div><div className="max-h-64 space-y-2 overflow-y-auto">{[...stats.lowProducts.map((product) => ({ id: product.id, name: product.name, stock: product.stock })), ...stats.lowParts.map((part) => ({ id: part.id, name: part.name, stock: part.stock }))].map((item) => <div key={item.id} className="flex items-center justify-between rounded-xl border px-3 py-2"><span className="truncate text-xs font-semibold">{item.name}</span><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${item.stock <= 0 ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning"}`}>{item.stock <= 0 ? "Rupture" : item.stock}</span></div>)}{stats.lowProducts.length + stats.lowParts.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Tous les stocks sont suffisants.</p>}</div></div>
    </div>
    <div className="rounded-2xl border bg-card p-5 shadow-card"><h3 className="mb-3 text-sm font-bold">Dernières ventes</h3><div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="border-b text-muted-foreground">{["Facture", "Date", "Client", "Total", "Mode"].map((heading) => <th key={heading} className="pb-2 text-left font-medium">{heading}</th>)}</tr></thead><tbody className="divide-y">{sales.filter((sale) => sale.status === "completed").slice(0, 8).map((sale) => <tr key={sale.id}><td className="py-2 font-mono text-primary">{sale.invoiceNumber}</td><td className="py-2 text-muted-foreground">{new Date(sale.createdAt).toLocaleDateString("fr-FR")}</td><td className="py-2">{sale.customerName}</td><td className="py-2 text-right font-semibold">{formatMoney(sale.total, settings.currency)}</td><td className="py-2 text-right capitalize">{sale.payment}</td></tr>)}{sales.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">Aucune vente enregistrée</td></tr>}</tbody></table></div></div>
  </PageBody>;
}
function Kpi({ label, value, sub, Icon, color }: { label: string; value: string; sub: string; Icon: React.ComponentType<{ className?: string }>; color: string }) { return <div className="rounded-2xl border bg-card p-5 shadow-card"><div className="flex items-start justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</p><Icon className={`h-5 w-5 shrink-0 ${color}`} /></div><p className={`mt-3 text-xl font-extrabold ${color}`}>{value}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{color === "text-success" ? <ArrowUpRight className="h-3 w-3" /> : color === "text-destructive" ? <ArrowDownRight className="h-3 w-3" /> : <Scissors className="h-3 w-3" />}{sub}</p></div>; }
