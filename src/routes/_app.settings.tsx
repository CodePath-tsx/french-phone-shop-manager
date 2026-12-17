import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Building2, Download, Palette, Printer, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { useMBStore } from "@/lib/mb-store";
import { createBackup, parseBackup } from "@/lib/backup";
import { setLanguage } from "@/i18n";
import { PageBody, PageHeader } from "@/components/app-shell";

export const Route = createFileRoute("/_app/settings")({ component: SettingsPage });
const inp = "w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";

function downloadJson(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function SettingsPage() {
  const settings = useMBStore((state) => state.settings);
  const setSettings = useMBStore((state) => state.setSettings);
  const [form, setForm] = useState(settings);
  const [importing, setImporting] = useState(false);

  const exportBackup = () => {
    const data = createBackup(useMBStore.getState() as unknown as Record<string, unknown>);
    downloadJson(new Blob([data], { type: "application/json;charset=utf-8" }), `logixstore-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`);
    toast.success("Sauvegarde JSON téléchargée.");
  };

  const importBackup = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) return toast.error("Le fichier dépasse la limite de 20 Mo.");
    setImporting(true);
    try {
      const data = parseBackup(await file.text());
      const count = ["products", "sales", "repairs", "flashServices"].reduce((sum, key) => sum + ((data as Record<string, unknown>)[key] as unknown[] | undefined)?.length ?? 0, 0);
      if (!window.confirm(`Cette restauration remplacera les données actuelles (${count} éléments principaux détectés). Continuer ?`)) return;
      localStorage.setItem("managbyte-db-v1", JSON.stringify({ state: data, version: 0 }));
      localStorage.setItem("managbyte-lang", "fr");
      toast.success("Sauvegarde restaurée. Rechargement…");
      window.setTimeout(() => window.location.reload(), 600);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de restaurer cette sauvegarde.");
    } finally { setImporting(false); }
  };

  const save = () => {
    if (!form.name.trim()) return toast.error("Le nom de l'entreprise est obligatoire.");
    if (!Number.isFinite(form.taxPct) || form.taxPct < 0 || form.taxPct > 100) return toast.error("La TVA doit être comprise entre 0 et 100 %.");
    if (!Number.isFinite(form.cashOpeningBalance)) return toast.error("Le solde initial de caisse est invalide.");
    setSettings({ ...form, name: form.name.trim(), language: "fr" });
    setLanguage("fr");
    toast.success("Paramètres enregistrés.");
  };

  return <PageBody><PageHeader title="Paramètres" description="Entreprise, caisse, impression et sauvegardes" />
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Entreprise et caisse" icon={Building2}>
        <Row label="Nom de l'entreprise"><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inp} /></Row>
        <Row label="Devise"><select value={form.currency} onChange={(event) => setForm({ ...form, currency: event.target.value })} className={inp}>{["DZD", "USD", "EUR", "SAR", "AED", "MAD", "TND", "EGP"].map((currency) => <option key={currency}>{currency}</option>)}</select></Row>
        <Row label="TVA par défaut (%)"><input type="number" value={form.taxPct} onChange={(event) => setForm({ ...form, taxPct: Number(event.target.value) })} className={inp} min={0} max={100} step={0.01} /></Row>
        <Row label={`Solde initial de caisse (${form.currency})`}><input type="number" value={form.cashOpeningBalance} onChange={(event) => setForm({ ...form, cashOpeningBalance: Number(event.target.value) })} className={inp} step={0.01} /></Row>
        <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">Le solde initial correspond aux espèces présentes avant la première opération enregistrée. La caisse ajoute ensuite les encaissements en espèces et soustrait les dépenses en espèces.</p>
        <Row label="Langue de l'application"><div className={`${inp} bg-muted/40 font-semibold`}>Français uniquement</div></Row>
      </Section>
      <Section title="Affichage et impression" icon={Palette}>
        <Row label="Thème"><div className="flex gap-2">{(["light", "dark"] as const).map((theme) => <button type="button" key={theme} onClick={() => setForm({ ...form, theme })} className={`flex-1 rounded-xl border py-2 text-sm font-semibold ${form.theme === theme ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent"}`}>{theme === "light" ? "Clair" : "Sombre"}</button>)}</div></Row>
        <Row label="Format des reçus"><div className="flex gap-2">{(["58mm", "80mm", "A4"] as const).map((size) => <button type="button" key={size} onClick={() => setForm({ ...form, printerSize: size })} className={`flex-1 rounded-xl border py-2 text-sm font-semibold ${form.printerSize === size ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent"}`}><Printer className="mx-auto mb-1 h-4 w-4" />{size}</button>)}</div></Row>
      </Section>
      <Section title="Sauvegarde et restauration JSON" icon={Download}>
        <div className="grid grid-cols-2 gap-3"><button type="button" onClick={exportBackup} className="flex items-center justify-center gap-2 rounded-xl bg-success py-3 text-sm font-bold text-success-foreground hover:opacity-90"><Download className="h-4 w-4" /> Exporter</button><label className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold hover:bg-accent ${importing ? "pointer-events-none opacity-50" : ""}`}><Upload className="h-4 w-4" />{importing ? "Lecture…" : "Importer"}<input type="file" accept=".json,application/json" className="hidden" disabled={importing} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void importBackup(file); }} /></label></div>
        <p className="mt-3 text-xs text-muted-foreground">Les anciens exports et les sauvegardes Zustand sont acceptés. Le fichier est validé avant tout remplacement ; un fichier invalide ne modifie aucune donnée.</p>
      </Section>
    </div>
    <button type="button" onClick={save} className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-primary"><Save className="h-4 w-4" /> Enregistrer les paramètres</button>
  </PageBody>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block"><span className="text-xs font-medium text-muted-foreground">{label}</span><div className="mt-1">{children}</div></label>; }
function Section({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) { return <div className="rounded-2xl border bg-card p-5 shadow-card"><div className="mb-4 flex items-center gap-2"><Icon className="h-4 w-4 text-primary" /><h3 className="font-bold">{title}</h3></div><div className="space-y-3">{children}</div></div>; }
