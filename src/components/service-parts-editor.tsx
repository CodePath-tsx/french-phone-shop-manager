import { Package, X } from "lucide-react";
import { formatMoney, type RepairPart, type SparePart } from "@/lib/mb-store";
import { multiplyMoney, partSellTotal } from "@/lib/finance";

const inp = "w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";

export function ServicePartsEditor({ parts, value, onChange, currency }: { parts: SparePart[]; value: RepairPart[]; onChange: (parts: RepairPart[]) => void; currency: string }) {
  const addPart = (partId: string) => {
    if (!partId || value.some((part) => part.partId === partId)) return;
    const part = parts.find((item) => item.id === partId);
    if (!part) return;
    onChange([...value, { partId: part.id, partName: part.name, qty: 1, unitPrice: part.sellPrice, unitCost: part.costPrice }]);
  };
  return <div className="space-y-3 rounded-xl border p-3">
    <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Package className="h-4 w-4 text-primary" /><p className="text-sm font-bold">Pièces de rechange utilisées</p></div><p className="text-sm font-bold text-primary">{formatMoney(partSellTotal(value), currency)}</p></div>
    <p className="text-xs text-muted-foreground">Leur prix de vente est ajouté au total. Leur coût est utilisé pour le bénéfice et leur stock est déduit à l'enregistrement.</p>
    {parts.length > 0 ? <select aria-label="Ajouter une pièce" className={inp} onChange={(event) => { addPart(event.target.value); event.target.value = ""; }} value=""><option value="">+ Ajouter une pièce…</option>{parts.filter((part) => !value.some((selected) => selected.partId === part.id)).map((part) => <option key={part.id} value={part.id}>{part.name} — Stock : {part.stock} — {formatMoney(part.sellPrice, currency)}</option>)}</select> : <p className="text-xs text-muted-foreground">Enregistrez d'abord vos pièces dans le stock.</p>}
    {value.map((selected) => {
      const stockPart = parts.find((part) => part.id === selected.partId);
      return <div key={selected.partId} className="grid grid-cols-[minmax(0,1fr)_72px_auto] items-center gap-2 rounded-lg border bg-muted/20 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_80px_110px_32px]">
        <div className="min-w-0"><p className="truncate text-xs font-semibold">{selected.partName}</p><p className="text-[10px] text-muted-foreground">{formatMoney(selected.unitPrice ?? 0, currency)} / unité{stockPart ? ` · Stock : ${stockPart.stock}` : ""}</p></div>
        <input aria-label={`Quantité de ${selected.partName}`} type="number" min="1" step="1" value={selected.qty} onChange={(event) => onChange(value.map((part) => part.partId === selected.partId ? { ...part, qty: Math.max(1, Math.floor(Number(event.target.value) || 1)) } : part))} className="w-full rounded-lg border bg-background px-2 py-1 text-center text-xs outline-none focus:ring-1 focus:ring-ring" />
        <span className="hidden text-right text-xs font-bold sm:block">{formatMoney(multiplyMoney(selected.unitPrice ?? 0, selected.qty), currency)}</span>
        <button type="button" onClick={() => onChange(value.filter((part) => part.partId !== selected.partId))} className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label={`Retirer ${selected.partName}`}><X className="h-3.5 w-3.5" /></button>
      </div>;
    })}
  </div>;
}
