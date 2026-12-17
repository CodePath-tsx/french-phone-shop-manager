import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Building2, Check, ChevronLeft, ChevronRight, Globe, Loader2, Store, Upload, User } from "lucide-react";
import { useMBStore } from "@/lib/mb-store";
import { hashPassword } from "@/lib/auth";
import { seedDemoData } from "@/lib/seed";
import { setLanguage } from "@/i18n";

export const Route = createFileRoute("/setup")({ beforeLoad: () => { if (typeof window !== "undefined" && useMBStore.getState().setupCompleted) throw redirect({ to: "/login" }); }, component: SetupWizard });
const CURRENCIES = ["DZD", "USD", "EUR", "MAD", "TND", "EGP", "SAR", "AED"];
const TZS = ["Africa/Algiers", "Africa/Casablanca", "Africa/Cairo", "Africa/Tunis", "Asia/Riyadh", "Asia/Dubai", "Europe/Paris", "Europe/London", "UTC"];
interface WizardData { companyName: string; logo: string; address: string; phone: string; taxId: string; currency: string; timezone: string; adminUsername: string; adminDisplayName: string; adminEmail: string; adminPassword: string; adminConfirm: string; addCashier: boolean; cashierUsername: string; cashierDisplayName: string; cashierPassword: string; includeDemo: boolean }
const inputCls = "w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring";

function SetupWizard() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<WizardData>({ companyName: "", logo: "", address: "", phone: "", taxId: "", currency: "DZD", timezone: "Africa/Algiers", adminUsername: "admin", adminDisplayName: "", adminEmail: "", adminPassword: "", adminConfirm: "", addCashier: true, cashierUsername: "caissier", cashierDisplayName: "", cashierPassword: "", includeDemo: true });
  const set = <K extends keyof WizardData>(key: K, value: WizardData[K]) => setData((current) => ({ ...current, [key]: value }));
  const onLogo = (file: File) => { if (file.size > 800_000) return toast.error("Le logo ne doit pas dépasser 800 Ko."); const reader = new FileReader(); reader.onload = () => set("logo", String(reader.result)); reader.readAsDataURL(file); };
  const validateStep = () => {
    if (step === 0 && !data.companyName.trim()) { toast.error("Saisissez le nom de l'entreprise."); return false; }
    if (step === 1) {
      if (!data.adminDisplayName.trim()) { toast.error("Saisissez le nom de l'administrateur."); return false; }
      if (!data.adminUsername.trim()) { toast.error("Saisissez le nom d'utilisateur de l'administrateur."); return false; }
      if (data.adminPassword.length < 6) { toast.error("Le mot de passe administrateur doit contenir au moins 6 caractères."); return false; }
      if (data.adminPassword !== data.adminConfirm) { toast.error("La confirmation du mot de passe ne correspond pas."); return false; }
      if (data.addCashier) {
        if (!data.cashierDisplayName.trim() || !data.cashierUsername.trim()) { toast.error("Complétez le nom et l'utilisateur du caissier."); return false; }
        if (data.cashierPassword.length < 4) { toast.error("Le mot de passe du caissier doit contenir au moins 4 caractères."); return false; }
        if (data.cashierUsername.toLowerCase() === data.adminUsername.toLowerCase()) { toast.error("Les deux comptes doivent avoir des noms d'utilisateur différents."); return false; }
      }
    }
    return true;
  };
  const finish = async () => {
    if (!validateStep()) return;
    setSaving(true);
    try {
      const store = useMBStore.getState(); const now = new Date().toISOString();
      store.setSettings({ name: data.companyName.trim(), logo: data.logo || undefined, address: data.address.trim() || undefined, phone: data.phone.trim() || undefined, taxId: data.taxId.trim() || undefined, currency: data.currency, language: "fr", timezone: data.timezone });
      store.upsertUser({ id: `u_admin_${crypto.randomUUID().slice(0, 8)}`, username: data.adminUsername.trim(), displayName: data.adminDisplayName.trim(), email: data.adminEmail.trim(), passwordHash: await hashPassword(data.adminPassword), role: "administrator", active: true, createdAt: now });
      if (data.addCashier) store.upsertUser({ id: `u_cashier_${crypto.randomUUID().slice(0, 8)}`, username: data.cashierUsername.trim(), displayName: data.cashierDisplayName.trim(), email: "", passwordHash: await hashPassword(data.cashierPassword), role: "cashier", active: true, createdAt: now });
      if (data.includeDemo) seedDemoData();
      store.markSetupCompleted(); setLanguage("fr"); toast.success("Configuration terminée."); void navigate({ to: "/activate" });
    } catch (error) { toast.error(`Échec de la configuration : ${error instanceof Error ? error.message : "erreur inconnue"}`); } finally { setSaving(false); }
  };
  const next = () => { if (!validateStep()) return; if (step < 2) setStep(step + 1); else void finish(); };
  const steps = [{ icon: Building2, title: "Entreprise", desc: "Coordonnées et identité" }, { icon: User, title: "Utilisateurs", desc: "Administrateur et caissier" }, { icon: Globe, title: "Région", desc: "Devise et fuseau horaire" }];
  return <div className="min-h-screen bg-linear-to-br from-primary/5 via-background to-background p-4 sm:p-8" dir="ltr"><div className="mx-auto max-w-3xl">
    <div className="mb-6 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-primary"><Store className="h-6 w-6" /></div><div><p className="text-2xl font-extrabold tracking-tight">LogixStore ERP</p><p className="text-xs uppercase tracking-widest text-muted-foreground">Configuration initiale</p></div></div>
    <div className="mb-6 grid grid-cols-3 gap-2">{steps.map((item, index) => { const Icon = item.icon; const active = index === step; const done = index < step; return <div key={item.title} className={`rounded-2xl border p-3 ${active ? "border-primary bg-primary/5" : done ? "border-success/40 bg-success/5" : "bg-card"}`}><div className="flex items-center gap-2"><div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${active ? "bg-primary text-primary-foreground" : done ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"}`}>{done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}</div><div className="min-w-0"><p className="truncate text-sm font-bold">{item.title}</p><p className="truncate text-[11px] text-muted-foreground">{item.desc}</p></div></div></div>; })}</div>
    <div className="rounded-3xl border bg-card p-6 shadow-elevated sm:p-8">
      {step === 0 && <div className="space-y-4"><h2 className="text-xl font-extrabold">Bienvenue dans LogixStore</h2><p className="text-sm text-muted-foreground">Commençons par les informations de votre entreprise.</p><Field label="Nom de l'entreprise *"><input autoFocus value={data.companyName} onChange={(event) => set("companyName", event.target.value)} className={inputCls} placeholder="Ex. Boutique du Centre" /></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Téléphone"><input value={data.phone} onChange={(event) => set("phone", event.target.value)} className={inputCls} placeholder="+213…" /></Field><Field label="Identifiant fiscal"><input value={data.taxId} onChange={(event) => set("taxId", event.target.value)} className={inputCls} /></Field></div><Field label="Adresse"><input value={data.address} onChange={(event) => set("address", event.target.value)} className={inputCls} /></Field><Field label="Logo"><div className="flex items-center gap-3"><label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed px-4 py-2.5 text-sm hover:bg-accent"><Upload className="h-4 w-4" /> Choisir un fichier<input type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) onLogo(file); }} /></label>{data.logo && <img src={data.logo} alt="Logo" className="h-12 w-12 rounded-lg border object-contain" />}</div></Field></div>}
      {step === 1 && <div className="space-y-4"><h2 className="text-xl font-extrabold">Créer les comptes</h2><p className="text-sm text-muted-foreground">Le compte administrateur est obligatoire. Le compte caissier est facultatif.</p><div className="space-y-3 rounded-2xl border bg-muted/30 p-4"><p className="text-sm font-bold">Compte administrateur</p><div className="grid gap-3 sm:grid-cols-2"><Field label="Nom complet *"><input autoFocus value={data.adminDisplayName} onChange={(event) => set("adminDisplayName", event.target.value)} className={inputCls} /></Field><Field label="Nom d'utilisateur *"><input value={data.adminUsername} onChange={(event) => set("adminUsername", event.target.value)} className={inputCls} /></Field><Field label="E-mail"><input type="email" value={data.adminEmail} onChange={(event) => set("adminEmail", event.target.value)} className={inputCls} /></Field><div /><Field label="Mot de passe (6+) *"><input type="password" value={data.adminPassword} onChange={(event) => set("adminPassword", event.target.value)} className={inputCls} /></Field><Field label="Confirmer le mot de passe *"><input type="password" value={data.adminConfirm} onChange={(event) => set("adminConfirm", event.target.value)} className={inputCls} /></Field></div></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={data.addCashier} onChange={(event) => set("addCashier", event.target.checked)} className="h-4 w-4" /> Ajouter un compte caissier maintenant</label>{data.addCashier && <div className="space-y-3 rounded-2xl border bg-muted/30 p-4"><p className="text-sm font-bold">Compte caissier</p><div className="grid gap-3 sm:grid-cols-2"><Field label="Nom complet *"><input value={data.cashierDisplayName} onChange={(event) => set("cashierDisplayName", event.target.value)} className={inputCls} /></Field><Field label="Nom d'utilisateur *"><input value={data.cashierUsername} onChange={(event) => set("cashierUsername", event.target.value)} className={inputCls} /></Field><Field label="Mot de passe (4+) *"><input type="password" value={data.cashierPassword} onChange={(event) => set("cashierPassword", event.target.value)} className={inputCls} /></Field></div></div>}</div>}
      {step === 2 && <div className="space-y-4"><h2 className="text-xl font-extrabold">Devise et région</h2><p className="text-sm text-muted-foreground">L'interface est exclusivement en français.</p><div className="grid gap-4 sm:grid-cols-2"><Field label="Devise"><select value={data.currency} onChange={(event) => set("currency", event.target.value)} className={inputCls}>{CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}</select></Field><Field label="Fuseau horaire"><select value={data.timezone} onChange={(event) => set("timezone", event.target.value)} className={inputCls}>{TZS.map((timezone) => <option key={timezone}>{timezone}</option>)}</select></Field></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={data.includeDemo} onChange={(event) => set("includeDemo", event.target.checked)} className="h-4 w-4" /> Ajouter des données de démonstration (produit, catégorie et client)</label><div className="rounded-xl border border-info/40 bg-info/5 p-3 text-xs text-info-foreground">Une clé de licence Ed25519 valide sera demandée à l'étape suivante.</div></div>}
      <div className="mt-6 flex items-center justify-between"><button type="button" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0 || saving} className="flex items-center gap-1 rounded-xl border px-4 py-2 text-sm font-medium disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Précédent</button><div className="text-xs text-muted-foreground">Étape {step + 1} sur {steps.length}</div><button type="button" onClick={next} disabled={saving} className="flex items-center gap-1 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-primary hover:bg-primary-hover disabled:opacity-60">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : step === 2 ? <>Terminer <Check className="h-4 w-4" /></> : <>Suivant <ChevronRight className="h-4 w-4" /></>}</button></div>
    </div>
  </div></div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block"><span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>{children}</label>; }
