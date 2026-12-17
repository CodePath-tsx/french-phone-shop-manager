import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, Banknote, CheckCircle2, Clock, CreditCard, History, Minus, Pause, Plus, Printer, ScanLine, Search, Smartphone, Trash2, UserPlus, X } from "lucide-react";
import { formatMoney, nextInvoiceNumber, useMBStore, type PaymentMethod, type Sale, type SaleItem } from "@/lib/mb-store";
import { calculateSaleTotals, PAYMENT_LABELS } from "@/lib/finance";
import { useAuthStore } from "@/lib/auth";
import { printSaleReceipt } from "@/lib/print";

export const Route = createFileRoute("/_app/pos")({ component: POSPage });

function HeldSalesModal({ heldSales, currency, onRestore, onClose }: { heldSales: Sale[]; currency: string; onRestore: (sale: Sale) => void; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
    <div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl bg-card shadow-elevated" dir="ltr" onClick={(event) => event.stopPropagation()}>
      <div className="flex items-center justify-between border-b p-4"><div className="flex items-center gap-2"><History className="h-5 w-5 text-primary" /><h3 className="text-lg font-bold">Ventes en attente</h3><span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-bold text-warning">{heldSales.length}</span></div><button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-accent" aria-label="Fermer"><X className="h-4 w-4" /></button></div>
      <div className="max-h-[60vh] divide-y overflow-y-auto">{heldSales.length === 0 ? <div className="py-16 text-center text-sm text-muted-foreground">Aucune vente en attente</div> : heldSales.map((sale) => <div key={sale.id} className="flex items-center gap-4 p-4 hover:bg-muted/30">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-warning/10 text-warning"><Clock className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1"><p className="text-sm font-bold">{sale.customerName}</p><p className="text-xs text-muted-foreground">{new Date(sale.createdAt).toLocaleString("fr-FR")} · {sale.items.length} article(s)</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{sale.items.map((item) => item.name).join(" · ")}</p></div>
        <div className="shrink-0 text-right"><p className="font-extrabold text-primary">{formatMoney(sale.total, currency)}</p><button type="button" onClick={() => onRestore(sale)} className="mt-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90">Reprendre</button></div>
      </div>)}</div>
    </div>
  </div>;
}

function POSPage() {
  const products = useMBStore((state) => state.products);
  const categories = useMBStore((state) => state.categories);
  const customers = useMBStore((state) => state.customers);
  const settings = useMBStore((state) => state.settings);
  const addSale = useMBStore((state) => state.addSale);
  const holdSale = useMBStore((state) => state.holdSale);
  const releaseHeld = useMBStore((state) => state.releaseHeld);
  const heldSales = useMBStore((state) => state.heldSales);
  const sales = useMBStore((state) => state.sales);
  const session = useAuthStore((state) => state.session);
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const [items, setItems] = useState<SaleItem[]>([]);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [discount, setDiscount] = useState(0);
  const [taxPct, setTaxPct] = useState(settings.taxPct);
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [amountPaid, setAmountPaid] = useState(0);
  const [showHeldModal, setShowHeldModal] = useState(false);

  const filteredProducts = useMemo(() => products.filter((product) => product.active).filter((product) => activeCat === "all" || product.categoryId === activeCat).filter((product) => {
    const search = query.trim().toLowerCase();
    return !search || [product.name, product.sku, product.barcode ?? ""].some((value) => value.toLowerCase().includes(search));
  }), [products, query, activeCat]);
  const totals = calculateSaleTotals(items, discount, taxPct);
  const change = Math.max(0, amountPaid - totals.total);

  const addProduct = (productId: string) => {
    const product = products.find((item) => item.id === productId);
    if (!product) return;
    if (product.stock <= 0) return toast.error("Ce produit est en rupture de stock.");
    setItems((current) => {
      const existing = current.find((item) => item.productId === productId);
      if (existing) {
        if (existing.quantity + 1 > product.stock) { toast.error("La quantité demandée dépasse le stock disponible."); return current; }
        return current.map((item) => item.productId === productId ? { ...item, quantity: item.quantity + 1, subtotal: (item.quantity + 1) * item.price } : item);
      }
      return [...current, { productId: product.id, name: product.name, price: product.price, cost: product.cost, quantity: 1, subtotal: product.price }];
    });
  };
  const updateQty = (productId: string, delta: number) => setItems((current) => current.map((item) => {
    if (item.productId !== productId) return item;
    const product = products.find((entry) => entry.id === productId);
    const quantity = item.quantity + delta;
    if (quantity < 1) return item;
    if (product && quantity > product.stock) { toast.error("Stock insuffisant."); return item; }
    return { ...item, quantity, subtotal: item.price * quantity };
  }));
  const clearCart = () => { setItems([]); setDiscount(0); setAmountPaid(0); };
  const restoreHeld = (sale: Sale) => {
    if (items.length > 0 && !window.confirm("Reprendre cette vente remplacera le panier actuel. Continuer ?")) return;
    releaseHeld(sale.id); setItems(sale.items); setDiscount(sale.discount); setTaxPct(sale.taxPct); setCustomerId(sale.customerId ?? ""); setAmountPaid(0); setShowHeldModal(false); toast.success("Vente reprise.");
  };
  const buildSale = (status: "completed" | "held"): Sale => {
    const customer = customers.find((item) => item.id === customerId);
    return { id: crypto.randomUUID(), invoiceNumber: nextInvoiceNumber(sales), customerId: customer?.id, customerName: customer?.name ?? "Client de passage", items, subtotal: totals.subtotal, discount: totals.discount, taxPct, total: totals.total, payment, status, cashierId: session?.userId ?? "unknown", createdAt: new Date().toISOString() };
  };
  const complete = (print: boolean) => {
    if (items.length === 0) return toast.error("Le panier est vide.");
    if (payment === "cash" && amountPaid > 0 && amountPaid < totals.total) return toast.error("Le montant reçu est inférieur au total.");
    try {
      const sale = buildSale("completed");
      addSale(sale);
      toast.success(`Vente terminée — ${sale.invoiceNumber}`);
      if (print) void printSaleReceipt(sale, settings, session?.displayName ?? "—", amountPaid > 0 ? amountPaid : undefined).catch((error) => toast.error(error instanceof Error ? error.message : "Échec de l'impression."));
      clearCart();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Impossible d'enregistrer la vente."); }
  };
  const hold = () => { if (items.length === 0) return; holdSale(buildSale("held")); toast.success("Vente mise en attente."); clearCart(); };

  return <>
    {showHeldModal && <HeldSalesModal heldSales={heldSales} currency={settings.currency} onRestore={restoreHeld} onClose={() => setShowHeldModal(false)} />}
    <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 lg:h-[calc(100vh-3.5rem)] lg:grid-cols-[minmax(0,1fr)_420px]" dir="ltr">
      <div className="flex min-h-0 flex-col overflow-hidden">
        <div className="border-b bg-card p-4"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un nom ou scanner un code-barres…" className="w-full rounded-2xl border-2 border-warning/60 bg-background py-3 pl-10 pr-11 text-sm outline-none focus:border-primary" /><ScanLine className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" /></div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1"><CatChip active={activeCat === "all"} onClick={() => setActiveCat("all")} label="Tous" />{categories.filter((category) => category.active).map((category) => <CatChip key={category.id} active={activeCat === category.id} onClick={() => setActiveCat(category.id)} label={category.name} />)}</div>
        </div>
        <div className="flex-1 overflow-y-auto p-4"><div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">{filteredProducts.map((product) => <button type="button" key={product.id} onClick={() => addProduct(product.id)} className="group relative overflow-hidden rounded-2xl border bg-card text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-elevated">
          <div className="relative aspect-square overflow-hidden bg-muted">{product.image ? <img src={product.image} alt={product.name} className="h-full w-full object-cover transition group-hover:scale-105" /> : <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">Sans image</div>}<span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs font-bold text-white ${product.stock <= product.minStock ? "bg-destructive" : "bg-warning"}`}>{product.stock}</span></div>
          <div className="p-3"><p className="truncate text-sm font-semibold">{product.name}</p><p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">{product.sku}</p><p className="mt-2 text-lg font-extrabold text-primary">{formatMoney(product.price, settings.currency)}</p></div>
        </button>)}{filteredProducts.length === 0 && <div className="col-span-full p-16 text-center text-sm text-muted-foreground">Aucun produit correspondant</div>}</div></div>
      </div>
      <aside className="flex min-h-0 flex-col border-l bg-card">
        <div className="space-y-2 border-b p-3"><div className="flex items-center gap-2 rounded-xl border bg-background px-3 py-2"><UserPlus className="h-4 w-4 text-muted-foreground" /><select value={customerId} onChange={(event) => setCustomerId(event.target.value)} className="flex-1 bg-transparent text-sm outline-none"><option value="">Client de passage</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></div><button type="button" onClick={() => setShowHeldModal(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-warning/40 bg-warning/5 py-2 text-xs font-semibold text-warning hover:bg-warning/10"><History className="h-3.5 w-3.5" /> Ventes en attente{heldSales.length > 0 && <span className="rounded-full bg-warning px-1.5 py-0.5 text-[10px] font-bold text-white">{heldSales.length}</span>}</button></div>
        <div className="flex items-center justify-between border-b px-4 py-3"><p className="text-sm font-bold">Panier</p><p className="text-xs text-muted-foreground">{items.length} article(s)</p></div>
        <div className="flex-1 overflow-y-auto">{items.length === 0 ? <div className="flex h-full min-h-40 flex-col items-center justify-center p-8 text-center"><p className="text-lg font-bold">Le panier est vide</p><p className="text-xs text-muted-foreground">Scannez un code-barres ou choisissez un produit</p></div> : <ul className="divide-y">{items.map((item) => <li key={item.productId} className="flex items-center gap-3 p-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">{formatMoney(item.price, settings.currency)}</p></div><div className="flex items-center gap-1 rounded-lg border"><button type="button" onClick={() => updateQty(item.productId, -1)} className="grid h-7 w-7 place-items-center hover:bg-accent" aria-label="Diminuer"><Minus className="h-3.5 w-3.5" /></button><span className="w-8 text-center text-sm font-bold">{item.quantity}</span><button type="button" onClick={() => updateQty(item.productId, 1)} className="grid h-7 w-7 place-items-center hover:bg-accent" aria-label="Augmenter"><Plus className="h-3.5 w-3.5" /></button></div><p className="w-20 text-right text-sm font-bold">{formatMoney(item.subtotal, settings.currency)}</p><button type="button" onClick={() => setItems((current) => current.filter((entry) => entry.productId !== item.productId))} className="grid h-7 w-7 place-items-center rounded-lg text-destructive hover:bg-destructive/10" aria-label="Retirer"><Trash2 className="h-3.5 w-3.5" /></button></li>)}</ul>}</div>
        <div className="space-y-2 border-t p-4 text-sm"><Row label="Sous-total" value={formatMoney(totals.subtotal, settings.currency)} /><div className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Remise</span><div className="flex items-center gap-2"><input aria-label="Remise" type="number" min="0" step="0.01" value={discount} onChange={(event) => setDiscount(Math.max(0, Number(event.target.value)))} className="w-24 rounded-lg border bg-background px-2 py-1 text-right text-sm outline-none focus:ring-2 focus:ring-ring" /><span className="w-20 text-right font-medium text-destructive">− {formatMoney(totals.discount, settings.currency)}</span></div></div><div className="flex items-center justify-between"><span className="text-muted-foreground">TVA (%)</span><div className="flex items-center gap-2"><input aria-label="TVA en pourcentage" type="number" min="0" max="100" step="0.01" value={taxPct} onChange={(event) => setTaxPct(Math.max(0, Math.min(100, Number(event.target.value))))} className="w-20 rounded-lg border bg-background px-2 py-1 text-right text-sm outline-none focus:ring-2 focus:ring-ring" /><span className="w-20 text-right font-medium">{formatMoney(totals.tax, settings.currency)}</span></div></div><div className="flex items-center justify-between border-t pt-3 text-lg font-extrabold"><span>Total</span><span className="text-primary">{formatMoney(totals.total, settings.currency)}</span></div>
          {payment === "cash" && <div className="space-y-2 rounded-xl border bg-muted/30 p-3"><div className="flex items-center justify-between"><span className="text-sm font-semibold">Montant reçu</span><input aria-label="Montant reçu" type="number" min="0" step="0.01" value={amountPaid || ""} onChange={(event) => setAmountPaid(Math.max(0, Number(event.target.value)))} placeholder={String(totals.total)} className="w-28 rounded-lg border bg-background px-2 py-1.5 text-right text-sm font-bold outline-none focus:ring-2 focus:ring-ring" /></div>{amountPaid > 0 && <div className={`flex items-center justify-between rounded-lg px-3 py-2 ${change >= 0 && amountPaid >= totals.total ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}><span className="text-sm font-semibold">{amountPaid >= totals.total ? "Monnaie à rendre" : "Montant manquant"}</span><span className="text-base font-extrabold">{formatMoney(amountPaid >= totals.total ? change : totals.total - amountPaid, settings.currency)}</span></div>}</div>}
          <p className="pt-1 text-xs font-semibold text-muted-foreground">Mode de paiement</p><div className="grid grid-cols-4 gap-2">{([{ method: "cash", Icon: Banknote }, { method: "card", Icon: CreditCard }, { method: "mobile", Icon: Smartphone }, { method: "transfer", Icon: ArrowLeftRight }] as const).map(({ method, Icon }) => <button type="button" key={method} onClick={() => setPayment(method)} className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[11px] font-semibold transition ${payment === method ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}><Icon className="h-4 w-4" />{PAYMENT_LABELS[method]}</button>)}</div>
          <div className="grid grid-cols-2 gap-2 pt-1"><button type="button" onClick={clearCart} className="flex items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 py-2.5 text-sm font-semibold text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /> Vider</button><button type="button" onClick={hold} className="flex items-center justify-center gap-2 rounded-xl border bg-muted/40 py-2.5 text-sm font-semibold hover:bg-accent"><Pause className="h-4 w-4" /> Attente</button></div>
          <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => complete(true)} className="flex items-center justify-center gap-2 rounded-xl bg-success py-3 text-sm font-bold text-success-foreground hover:opacity-90"><Printer className="h-4 w-4" /> Payer + imprimer</button><button type="button" onClick={() => complete(false)} className="flex items-center justify-center gap-2 rounded-xl bg-info py-3 text-sm font-bold text-info-foreground hover:opacity-90"><CheckCircle2 className="h-4 w-4" /> Payer</button></div>
        </div>
      </aside>
    </div>
  </>;
}

function Row({ label, value }: { label: string; value: string }) { return <div className="flex items-center justify-between"><span className="text-muted-foreground">{label}</span><span className="font-medium">{value}</span></div>; }
function CatChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) { return <button type="button" onClick={onClick} className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${active ? "bg-primary text-primary-foreground shadow-primary" : "bg-muted hover:bg-accent"}`}>{label}</button>; }
