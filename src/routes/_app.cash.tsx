import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Banknote, CreditCard, Receipt, Wallet } from "lucide-react";
import { formatMoney, useMBStore } from "@/lib/mb-store";
import { getFinancialSummary, PAYMENT_LABELS, type FinanceState } from "@/lib/finance";
import { PageBody, PageHeader } from "@/components/app-shell";

export const Route = createFileRoute("/_app/cash")({ component: CashPage });
type Range = "today" | "month" | "all";

function CashPage() {
  const sales = useMBStore((state) => state.sales);
  const products = useMBStore((state) => state.products);
  const repairs = useMBStore((state) => state.repairs);
  const flashServices = useMBStore((state) => state.flashServices);
  const spareParts = useMBStore((state) => state.spareParts);
  const expenses = useMBStore((state) => state.expenses);
  const servicePayments = useMBStore((state) => state.servicePayments);
  const settings = useMBStore((state) => state.settings);
  const [range, setRange] = useState<Range>("today");
  const [method, setMethod] = useState("all");

  const summary = useMemo(() => {
    const from = range === "all" ? undefined : new Date();
    if (from) {
      if (range === "today") from.setHours(0, 0, 0, 0);
      else { from.setDate(1); from.setHours(0, 0, 0, 0); }
    }
    const state: FinanceState = { sales, products, repairs, flashServices, spareParts, expenses, servicePayments, settings };
    return getFinancialSummary(state, from);
  }, [range, sales, products, repairs, flashServices, spareParts, expenses, servicePayments, settings]);
  const entries = summary.entries.filter((entry) => method === "all" || entry.method === method);
  const nonCashCollected = summary.entries.filter((entry) => entry.amount > 0 && entry.method !== "cash").reduce((sum, entry) => sum + entry.amount, 0);

  return <PageBody><PageHeader title="Caisse" description="Le solde réel, sans compter les dettes ni les montants non encaissés" actions={<Link to="/settings" className="rounded-xl border bg-card px-4 py-2 text-sm font-semibold hover:bg-accent">Modifier le solde initial</Link>} />
    <div className="overflow-hidden rounded-3xl bg-primary text-primary-foreground shadow-elevated"><div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between md:p-8"><div><div className="flex items-center gap-2 text-sm font-semibold opacity-80"><Wallet className="h-5 w-5" /> Espèces actuellement en caisse</div><p className="mt-3 text-4xl font-extrabold tracking-tight">{formatMoney(summary.cashBalance, settings.currency)}</p><p className="mt-2 text-xs opacity-75">Solde initial + encaissements en espèces − dépenses en espèces</p></div><Banknote className="h-20 w-20 opacity-15" /></div></div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><CashCard label="Entrées en espèces" value={summary.periodCashIn} currency={settings.currency} color="text-success" /><CashCard label="Sorties en espèces" value={summary.periodCashOut} currency={settings.currency} color="text-destructive" /><CashCard label="Autres paiements reçus" value={nonCashCollected} currency={settings.currency} color="text-info" /><CashCard label="Restes à encaisser" value={summary.receivables} currency={settings.currency} color="text-warning" /></div>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3"><div className="flex gap-1">{(["today", "month", "all"] as const).map((key) => <button type="button" key={key} onClick={() => setRange(key)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${range === key ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>{key === "today" ? "Aujourd'hui" : key === "month" ? "Ce mois" : "Tout"}</button>)}</div><select aria-label="Filtrer par mode de paiement" value={method} onChange={(event) => setMethod(event.target.value)} className="rounded-xl border bg-background px-3 py-2 text-sm outline-none"><option value="all">Tous les modes</option>{Object.entries(PAYMENT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
    <div className="overflow-hidden rounded-2xl border bg-card shadow-card"><div className="border-b p-4"><h2 className="font-bold">Journal des mouvements</h2><p className="text-xs text-muted-foreground">Chaque montant est rattaché à sa vente, réparation, flash ou dépense.</p></div><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted/40 text-xs uppercase text-muted-foreground"><tr>{["Date", "Source", "Référence", "Description", "Mode", "Mouvement"].map((heading) => <th key={heading} className="p-4 text-left">{heading}</th>)}</tr></thead><tbody className="divide-y">{entries.map((entry) => <tr key={entry.id} className="hover:bg-muted/20"><td className="whitespace-nowrap p-4 text-xs text-muted-foreground">{new Date(entry.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td><td className="p-4"><span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-xs font-semibold">{entry.source === "expense" ? <Receipt className="h-3 w-3" /> : entry.source === "sale" ? <CreditCard className="h-3 w-3" /> : <Banknote className="h-3 w-3" />}{entry.source === "sale" ? "Vente" : entry.source === "repair" ? "Réparation" : entry.source === "flash" ? "Flash" : "Dépense"}</span></td><td className="p-4 font-mono text-xs">{entry.reference}</td><td className="max-w-64 truncate p-4">{entry.description}</td><td className="p-4 text-xs">{PAYMENT_LABELS[entry.method]}</td><td className={`p-4 text-right font-extrabold ${entry.amount >= 0 ? "text-success" : "text-destructive"}`}><span className="inline-flex items-center gap-1">{entry.amount >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}{entry.amount >= 0 ? "+" : "−"}{formatMoney(Math.abs(entry.amount), settings.currency)}</span></td></tr>)}{entries.length === 0 && <tr><td colSpan={6} className="p-12 text-center text-muted-foreground">Aucun mouvement sur cette période</td></tr>}</tbody></table></div></div>
  </PageBody>;
}
function CashCard({ label, value, currency, color }: { label: string; value: number; currency: string; color: string }) { return <div className="rounded-2xl border bg-card p-5 shadow-card"><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</p><p className={`mt-3 text-xl font-extrabold ${color}`}>{formatMoney(value, currency)}</p></div>; }
