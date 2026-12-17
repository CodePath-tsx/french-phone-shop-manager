import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Pencil, Plus, Printer, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatMoney, useMBStore, type Product } from "@/lib/mb-store";
import { PageBody, PageHeader } from "@/components/app-shell";
import { ProductDialog } from "@/components/product-dialog";
import { printProductLabel } from "@/lib/print";

export const Route = createFileRoute("/_app/products")({ component: ProductsPage });

function ProductsPage() {
  const products = useMBStore((state) => state.products);
  const categories = useMBStore((state) => state.categories);
  const settings = useMBStore((state) => state.settings);
  const removeProduct = useMBStore((state) => state.removeProduct);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<Product | null>(null);
  const [open, setOpen] = useState(false);
  const [labelTarget, setLabelTarget] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [printing, setPrinting] = useState(false);

  const filtered = useMemo(() => products.filter((product) => {
    if (cat !== "all" && product.categoryId !== cat) return false;
    if (status === "active" && !product.active) return false;
    if (status === "inactive" && product.active) return false;
    const query = q.trim().toLowerCase();
    return !query || [product.name, product.sku, product.barcode ?? ""].some((value) => value.toLowerCase().includes(query));
  }), [products, q, cat, status]);

  const printLabels = async (count: number) => {
    if (!labelTarget || printing) return;
    setPrinting(true);
    try {
      await printProductLabel(labelTarget, settings, count);
      setLabelTarget(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Échec de l'impression.");
    } finally { setPrinting(false); }
  };

  return (
    <PageBody>
      <PageHeader title="Produits" description="Catalogue, prix, stock et codes-barres" actions={<button type="button" onClick={() => { setEditing(null); setOpen(true); }} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-primary hover:bg-primary-hover"><Plus className="h-4 w-4" /> Ajouter un produit</button>} />
      <div className="rounded-2xl border bg-card p-4 shadow-card">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Rechercher par nom, SKU ou code-barres…" className="w-full rounded-xl border bg-background py-2.5 pl-10 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div>
          <select value={cat} onChange={(event) => setCat(event.target.value)} className="rounded-xl border bg-background px-3 py-2.5 text-sm outline-none"><option value="all">Toutes les catégories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border bg-background px-3 py-2.5 text-sm outline-none"><option value="all">Tous les statuts</option><option value="active">Actifs</option><option value="inactive">Inactifs</option></select>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
        <div className="flex items-center justify-between border-b p-4"><p className="text-sm"><span className="font-bold">{filtered.length}</span> produit(s) affiché(s)</p></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground"><tr>{["Image", "Produit", "Code-barres", "Catégorie", "Achat", "Vente", "Stock", "Statut", "Actions"].map((heading) => <th key={heading} className="p-4 text-left">{heading}</th>)}</tr></thead>
            <tbody className="divide-y">
              {filtered.map((product) => {
                const category = categories.find((item) => item.id === product.categoryId);
                return <tr key={product.id} className="hover:bg-muted/20">
                  <td className="p-4"><div className="h-12 w-12 overflow-hidden rounded-xl bg-muted">{product.image ? <img src={product.image} alt={product.name} className="h-full w-full object-cover" /> : null}</div></td>
                  <td className="p-4"><p className="font-bold">{product.name}</p><p className="font-mono text-xs text-muted-foreground">{product.sku}</p></td>
                  <td className="p-4 font-mono text-xs">{product.barcode || "—"}</td>
                  <td className="p-4">{category ? <span className="rounded-lg bg-muted px-2 py-1 text-xs font-semibold">{category.name}</span> : "—"}</td>
                  <td className="p-4 text-muted-foreground">{formatMoney(product.cost, settings.currency)}</td>
                  <td className="p-4 font-bold">{formatMoney(product.price, settings.currency)}</td>
                  <td className="p-4"><span className={`rounded-lg px-2 py-1 text-xs font-semibold ${product.stock > product.minStock ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"}`}>{product.stock} en stock</span></td>
                  <td className="p-4"><span className={`text-xs font-semibold ${product.active ? "text-success" : "text-muted-foreground"}`}>{product.active ? "Actif" : "Inactif"}</span></td>
                  <td className="p-4"><div className="flex items-center gap-1">
                    <button type="button" onClick={() => { setEditing(product); setOpen(true); }} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-accent" aria-label={`Modifier ${product.name}`}><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setLabelTarget(product)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-accent" aria-label={`Imprimer le code-barres de ${product.name}`} title="Imprimer le code-barres"><Printer className="h-4 w-4" /></button>
                    <button type="button" onClick={() => setDeleteTarget(product)} className="grid h-8 w-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10" aria-label={`Supprimer ${product.name}`}><Trash2 className="h-4 w-4" /></button>
                  </div></td>
                </tr>;
              })}
              {filtered.length === 0 && <tr><td colSpan={9} className="p-12 text-center text-muted-foreground">Aucun produit trouvé</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <ProductDialog open={open} onOpenChange={setOpen} product={editing} />
      {labelTarget && <PrintLabelDialog product={labelTarget} busy={printing} onClose={() => { if (!printing) setLabelTarget(null); }} onConfirm={(count) => void printLabels(count)} />}
      {deleteTarget && <ConfirmDeleteDialog name={deleteTarget.name} onClose={() => setDeleteTarget(null)} onConfirm={() => { removeProduct(deleteTarget.id); toast.success("Produit supprimé."); setDeleteTarget(null); }} />}
    </PageBody>
  );
}

function PrintLabelDialog({ product, busy, onClose, onConfirm }: { product: Product; busy: boolean; onClose: () => void; onConfirm: (count: number) => void }) {
  const [count, setCount] = useState(6);
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
    <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-elevated" onClick={(event) => event.stopPropagation()} dir="ltr">
      <h2 className="mb-1 text-lg font-bold">Imprimer le code-barres</h2><p className="mb-1 text-sm font-semibold">{product.name}</p><p className="mb-4 font-mono text-xs text-muted-foreground">{product.barcode || product.sku}</p>
      <label className="block"><span className="text-xs font-medium text-muted-foreground">Nombre d'étiquettes</span><input autoFocus type="number" min={1} max={200} value={count} onChange={(event) => setCount(Math.max(1, Math.min(200, Number(event.target.value) || 1)))} className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" /></label>
      <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={onClose} className="rounded-xl border px-4 py-2 text-sm font-medium">Annuler</button><button type="button" disabled={busy} onClick={() => onConfirm(count)} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"><Printer className="h-4 w-4" /> {busy ? "Préparation…" : "Imprimer"}</button></div>
    </div>
  </div>;
}

function ConfirmDeleteDialog({ name, onClose, onConfirm }: { name: string; onClose: () => void; onConfirm: () => void }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}><div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-elevated" onClick={(event) => event.stopPropagation()}><h2 className="mb-4 text-lg font-bold">Supprimer définitivement « {name} » ?</h2><div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-xl border px-4 py-2 text-sm font-medium">Annuler</button><button type="button" onClick={onConfirm} className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground">Supprimer</button></div></div></div>;
}
