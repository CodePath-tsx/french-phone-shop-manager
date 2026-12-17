import { useEffect, useState, type ReactNode } from "react";
import { Menu, Sun, Moon, Monitor } from "lucide-react";
import { AppSidebar } from "./app-sidebar";
import { NotificationCenter } from "./notification-center";
import { applyStoredLanguage } from "@/i18n";
import { applyTheme, getStoredTheme, type Theme } from "@/lib/theme";

interface Props { children: ReactNode }

export function AppShell({ children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>("auto");

  useEffect(() => {
    applyStoredLanguage();
    setTheme(getStoredTheme());
  }, []);

  const cycleTheme = () => {
    const order: Theme[] = ["light", "dark", "auto"];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
    applyTheme(next);
  };
  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground" dir="ltr">
      <div className="hidden md:block"><AppSidebar /></div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div className="absolute bottom-0 left-0 top-0 w-72 bg-sidebar shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <AppSidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-card/80 px-3 backdrop-blur md:px-6">
          <button type="button" onClick={() => setMobileOpen(true)} className="grid h-10 w-10 place-items-center rounded-xl border hover:bg-accent md:hidden" aria-label="Ouvrir le menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">FR</span>
          <button type="button" onClick={cycleTheme} className="grid h-10 w-10 place-items-center rounded-xl border bg-card hover:bg-accent" aria-label="Changer le thème">
            <ThemeIcon className="h-4 w-4" />
          </button>
          <NotificationCenter />
        </header>
        <main className="min-w-0 flex-1 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}

interface PageHeaderProps { title: string; description?: string; actions?: ReactNode }

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export function PageBody({ children }: { children: ReactNode }) {
  return <div className="space-y-6 p-3 md:p-8">{children}</div>;
}
