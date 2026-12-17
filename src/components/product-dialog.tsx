import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { useMBStore, type Product } from "@/lib/mb-store";
import { generateEAN13, makeBarcodeDataUrl } from "@/lib/print";

interface Props { open: boolean; onOpenChange: (open: boolean) => void; product: Product | null }

const inp = "w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1"><label className="text-xs font-semibold text-muted-foreground">{label}</label>{children}</div>;
}

function empty(): Product {
  return { id: crypto.randomUUID(), name: "", sku: "", barcode: generateEAN13(), categoryId: undefined, cost: 0, price: 0, stock: 0, minStock: 5, image: undefined, description: "", active: true, createdAt: new Date().toISOString() };
}

export function ProductDialog({ open, onOpenChange, product }: Props) {
  const upsert = useMBStore((state) => state.upsertProduct);
  const categories = useMBStore((state) => state.categories);
  const products = useMBStore((state) => state.products);
  const [form, setForm] = useState<Product>(() => empty());
  const [preview, setPreview] = useState("");

  useEffect(() => { if (open) setForm(product ? { ...product } : empty()); }, [product, open]);

  useEffect(() => {
    let alive = true;
    const code = (form.barcode ?? "").trim();
    if (!code) { setPreview(""); return; }
    const isEan13 = /^\d{13}$/.test(code);
    makeBarcodeDataUrl(code, { format: isEan13 ? "EAN13" : "CODE128", height: 40, width: 1.8 })
      .then((url) => { if (alive) setPreview(url); })
      .catch(() => { if (alive) setPreview(""); });
    return () => { alive = false; };
  }, [form.barcode]);

  if (!open) return null;

  const save = () => {
    const name = form.name.trim();
    const sku = form.sku.trim();
    const barcode = form.barcode?.trim() || generateEAN13();
    if (!name) return toast.error("Le nom du produit est obligatoire.");
    if (!sku) return toast.error("Le SKU est obligatoire.");
    if (products.some((item) => item.id !== form.id && item.sku.toLowerCase() === sku.toLowerCase())) return toast.error("Ce SKU est déjà utilisé par un autre produit.");
    if (products.some((item) => item.id !== form.id && item.barcode?.toLowerCase() === barcode.toLowerCase())) return toast.error("Ce code-barres est déjà utilisé par un autre produit.");
    if (!preview) return toast.error("Le code-barres est invalide. Corrigez-le ou générez un nouveau code.");
    if (![form.cost, form.price, form.stock, form.minStock].every(Number.isFinite) || form.cost < 0 || form.price < 0 || form.stock < 0 || form.minStock < 0) return toast.error("Les prix et les stocks doivent être des nombres positifs.");
    upsert({ ...form, name, sku, barcode, saleType: "piece", unit: undefined, createdAt: form.createdAt || new Date().toISOString() });
    toast.success(product ? "Produit mis à jour." : "Produit ajouté.");
    onOpenChange(false);
  };

  const onImage = (file: File | null) => {
    if (!file) return;
    if (file.size > 800_000) return toast.error("L'image ne doit pas dépasser 800 Ko.");
    const reader = new FileReader();
    reader.onload = () => setForm((current) => ({ ...current, image: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => onOpenChange(false)}>
      <div role="dialog" aria-modal="true" aria-label={product ? "Modifier le produit" : "Ajouter un produit"} className="w-full max-w-2xl rounded-2xl bg-card shadow-elevated" onClick={(event) => event.stopPropagation()} dir="ltr" onKeyDown={(event) => { if (event.key === "Escape") onOpenChange(false); }}>
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-lg font-bold">{product ? "Modifier le produit" : "Ajouter un produit"}</h2>
          <button type="button" onClick={() => onOpenChange(false)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-accent" aria-label="Fermer"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid max-h-[75vh] gap-4 overflow-y-auto p-5 md:grid-cols-2">
          <Field label="Nom *"><input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inp} /></Field>
          <Field label="SKU *"><input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} className={inp} /></Field>
          <div className="md:col-span-2">
            <Field label="Code-barres unique">
              <div className="flex items-center gap-2">
                <input value={form.barcode ?? ""} onChange={(event) => setForm({ ...form, barcode: event.target.value })} className={inp} />
                <button type="button" onClick={() => setForm((current) => ({ ...current, barcode: generateEAN13() }))} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border hover:bg-accent" title="Générer un nouveau code" aria-label="Générer un nouveau code-barres"><RefreshCw className="h-4 w-4" /></button>
              </div>
              {preview ? <img src={preview} alt={`Code-barres ${form.barcode}`} className="mt-2 h-10 w-auto" /> : <p className="mt-2 text-xs text-destructive">Code invalide : utilisez un EAN-13 valide ou un CODE128.</p>}
            </Field>
          </div>
          <Field label="Catégorie"><select value={form.categoryId ?? ""} onChange={(event) => setForm({ ...form, categoryId: event.target.value || undefined })} className={inp}><option value="">— Sans catégorie —</option>{categories.filter((category) => category.active).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></Field>
          <Field label="Statut"><select value={form.active ? "1" : "0"} onChange={(event) => setForm({ ...form, active: event.target.value === "1" })} className={inp}><option value="1">Actif</option><option value="0">Inactif</option></select></Field>
          <Field label="Prix d'achat"><input type="number" min="0" step="0.01" value={form.cost} onChange={(event) => setForm({ ...form, cost: Number(event.target.value) })} className={inp} /></Field>
          <Field label="Prix de vente"><input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} className={inp} /></Field>
          <Field label="Stock actuel"><input type="number" min="0" step="1" value={form.stock} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} className={inp} /></Field>
          <Field label="Seuil d'alerte"><input type="number" min="0" step="1" value={form.minStock} onChange={(event) => setForm({ ...form, minStock: Number(event.target.value) })} className={inp} /></Field>
          <div className="md:col-span-2"><Field label="Description"><textarea rows={2} value={form.description ?? ""} onChange={(event) => setForm({ ...form, description: event.target.value })} className={`${inp} resize-none`} /></Field></div>
          <div className="space-y-2 md:col-span-2">
            <label className="text-xs font-semibold text-muted-foreground">Image du produit</label>
            <div className="flex items-center gap-4">
              {form.image ? <img src={form.image} className="h-20 w-20 rounded-xl border object-cover" alt="Produit" /> : <div className="grid h-20 w-20 place-items-center rounded-xl border-2 border-dashed text-xs text-muted-foreground">Aucune image</div>}
              <div className="space-y-2">
                <label className="block cursor-pointer rounded-xl border bg-muted/40 px-4 py-2 text-center text-xs font-medium hover:bg-accent">Choisir une image<input type="file" accept="image/*" className="hidden" onChange={(event) => onImage(event.target.files?.[0] ?? null)} /></label>
                {form.image && <button type="button" onClick={() => setForm({ ...form, image: undefined })} className="block w-full text-xs text-destructive hover:underline">Supprimer l'image</button>}
              </div>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t p-4">
          <button type="button" onClick={() => onOpenChange(false)} className="rounded-xl border px-5 py-2 text-sm font-semibold hover:bg-accent">Annuler</button>
          <button type="button" onClick={save} className="rounded-xl bg-primary px-5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90">Enregistrer</button>
        </div>
      </div>
    </div>
  );
}
