import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, X, Pencil, Trash2, Scissors, AlertTriangle, Package, DollarSign } from "lucide-react";
import { toast } from "sonner";
import { useMBStore, formatMoney, type SparePart } from "@/lib/mb-store";
import { PageBody, PageHeader } from "@/components/app-shell";

export const Route = createFileRoute("/_app/spare-parts")({ component: SparePartsPage });

const inp = "w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";
const Field = ({ label, children, col2 }: { label: string; children: React.ReactNode; col2?: boolean }) => (
  <div className={col2 ? "md:col-span-2 space-y-1" : "space-y-1"}>
    <label className="text-xs font-semibold text-muted-foreground">{label}</label>
    {children}
  </div>
);

function empty(): Omit<SparePart, "id" | "createdAt"> {
  return { name: "", reference: "", brand: "", supplier: "", costPrice: 0, sellPrice: 0, stock: 0, minStock: 5, location: "", entryDate: new Date().toISOString().split("T")[0], compatibleModels: "", notes: "" };
}

function SparePartDialog({ part, onClose, onSave }: { part: SparePart | null; onClose: () => void; onSave: (p: SparePart) => void }) {
  const [form, setForm] = useState<Omit<SparePart, "id" | "createdAt">>(
    part ? { name: part.name, reference: part.reference ?? "", brand: part.brand ?? "", supplier: part.supplier ?? "", costPrice: part.costPrice, sellPrice: part.sellPrice, stock: part.stock, minStock: part.minStock, location: part.location ?? "", entryDate: part.entryDate, compatibleModels: part.compatibleModels ?? "", notes: part.notes ?? "" }
    : empty()
  );
  const s = (k: keyof typeof form, v: string | number) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (!form.name.trim()) return toast.error("Nom de la pièce requis");
    onSave({ ...form, id: part?.id ?? crypto.randomUUID(), createdAt: part?.createdAt ?? new Date().toISOString() });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-2xl bg-card shadow-elevated" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-base font-bold">{part ? "Modifier la pièce" : "Nouvelle pièce de rechange"}</h2>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-5 grid gap-4 md:grid-cols-2">
          <Field label="Nom de la pièce *"><input value={form.name} onChange={(e) => s("name", e.target.value)} className={inp} placeholder="Ex: Écran iPhone 13" /></Field>
          <Field label="Référence"><input value={form.reference} onChange={(e) => s("reference", e.target.value)} className={inp} placeholder="00000" /></Field>
          <Field label="Marque"><input value={form.brand} onChange={(e) => s("brand", e.target.value)} className={inp} placeholder="Apple, Samsung..." /></Field>
          <Field label="Fournisseur"><input value={form.supplier} onChange={(e) => s("supplier", e.target.value)} className={inp} /></Field>
          <Field label="Prix d'achat (DZ)"><input type="number" min="0" value={form.costPrice} onChange={(e) => s("costPrice", Number(e.target.value))} className={inp} /></Field>
          <Field label="Prix de vente (DZ)"><input type="number" min="0" value={form.sellPrice} onChange={(e) => s("sellPrice", Number(e.target.value))} className={inp} /></Field>
          <Field label="Stock initial"><input type="number" min="0" value={form.stock} onChange={(e) => s("stock", Number(e.target.value))} className={inp} /></Field>
          <Field label="Seuil de stock"><input type="number" min="0" value={form.minStock} onChange={(e) => s("minStock", Number(e.target.value))} className={inp} /></Field>
          <Field label="Emplacement"><input value={form.location} onChange={(e) => s("location", e.target.value)} className={inp} placeholder="Ex: Étagère A3" /></Field>
          <Field label="Date d'entrée"><input type="date" value={form.entryDate} onChange={(e) => s("entryDate", e.target.value)} className={inp} /></Field>
          <Field label="Modèles compatibles" col2><input value={form.compatibleModels} onChange={(e) => s("compatibleModels", e.target.value)} className={inp} placeholder="Ex: iPhone 12, iPhone 13, Samsung S21..." /></Field>
          <Field label="Notes" col2><textarea rows={2} value={form.notes} onChange={(e) => s("notes", e.target.value)} className={`${inp} resize-none`} /></Field>
        </div>
        <div className="flex justify-end gap-3 border-t p-4">
          <button onClick={onClose} className="rounded-xl border px-5 py-2 text-sm font-semibold hover:bg-accent">Annuler</button>
          <button onClick={save} className="rounded-xl bg-primary px-5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90">Enregistrer</button>
        </div>
      </div>
    </div>
  );
}

function SparePartsPage() {
  const spareParts    = useMBStore((s) => s.spareParts);
  const upsert        = useMBStore((s) => s.upsertSparePart);
  const remove        = useMBStore((s) => s.removeSparePart);
  const settings      = useMBStore((s) => s.settings);
  const currency      = settings.currency;

  const [q, setQ]         = useState("");
  const [dialog, setDialog] = useState<{ open: boolean; part: SparePart | null }>({ open: false, part: null });

  const filtered = spareParts.filter((p) =>
    [p.name, p.reference, p.brand, p.compatibleModels].some((f) => (f ?? "").toLowerCase().includes(q.toLowerCase()))
  );

  const totalVal  = spareParts.reduce((a, p) => a + p.costPrice * p.stock, 0);
  const lowStock  = spareParts.filter((p) => p.stock <= p.minStock).length;

  const handleSave = (p: SparePart) => { upsert(p); toast.success("Pièce enregistrée"); };
  const handleDel  = (id: string) => { if (confirm("Supprimer cette pièce?")) { remove(id); toast.success("Supprimée"); } };

  return (
    <PageBody>
      {dialog.open && <SparePartDialog part={dialog.part} onClose={() => setDialog({ open: false, part: null })} onSave={handleSave} />}

      <PageHeader
        title="Pièces de rechange"
        description="Gérez votre stock de pièces détachées"
        actions={
          <button onClick={() => setDialog({ open: true, part: null })}
            className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
            <Plus className="h-4 w-4" /> Nouvelle pièce
          </button>
        }
      />

      {/* KPI */}
      <div className="grid gap-4 grid-cols-3">
        {[
          { label: "Total pièces", value: String(spareParts.length), Icon: Package, color: "text-primary" },
          { label: "Stock faible", value: String(lowStock), Icon: AlertTriangle, color: "text-warning" },
          { label: "Valeur totale", value: formatMoney(totalVal, currency), Icon: DollarSign, color: "text-success" },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border bg-card p-4 shadow-card">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{k.label}</p>
              <k.Icon className={`h-4 w-4 ${k.color}`} />
            </div>
            <p className={`text-xl font-extrabold ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="rounded-2xl border bg-card p-3 shadow-card">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher par nom, référence, marque ou modèle compatible..."
          className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
        <div className="border-b px-4 py-3 text-xs text-muted-foreground">
          <span className="font-bold text-foreground">{filtered.length}</span> pièce(s)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {["Date", "Nom", "Référence", "Marque", "Px achat", "Px vente", "Stock", "Seuil", "Modèles", "Emplacement", "Fournisseur", ""].map((h) => (
                  <th key={h} className="p-3 text-right whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.length === 0
                ? <tr><td colSpan={12} className="p-12 text-center text-muted-foreground">Aucune pièce de rechange</td></tr>
                : filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/20">
                    <td className="p-3 whitespace-nowrap text-xs text-muted-foreground">{new Date(p.entryDate).toLocaleDateString("fr-DZ")}</td>
                    <td className="p-3 font-bold whitespace-nowrap">{p.name}</td>
                    <td className="p-3 font-mono text-xs">{p.reference || "—"}</td>
                    <td className="p-3">{p.brand || "—"}</td>
                    <td className="p-3 text-right">{formatMoney(p.costPrice, currency)}</td>
                    <td className="p-3 text-right font-semibold text-primary">{formatMoney(p.sellPrice, currency)}</td>
                    <td className={`p-3 text-center font-bold ${p.stock <= p.minStock ? "text-destructive" : "text-success"}`}>{p.stock}</td>
                    <td className="p-3 text-center">{p.minStock}</td>
                    <td className="p-3 max-w-[140px] truncate text-xs">{p.compatibleModels || "—"}</td>
                    <td className="p-3 text-xs">{p.location || "—"}</td>
                    <td className="p-3 text-xs">{p.supplier || "—"}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => setDialog({ open: true, part: p })} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-accent text-muted-foreground hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => handleDel(p.id)} className="grid h-7 w-7 place-items-center rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      </div>
    </PageBody>
  );
}
