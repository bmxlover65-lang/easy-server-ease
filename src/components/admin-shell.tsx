import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  LayoutDashboard, Package, Wallet, ServerCog, BarChart3, SlidersHorizontal,
  MessageCircle, LogOut, Menu, X, ShieldCheck, ExternalLink, Users, ScrollText,
} from "lucide-react";

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; hint: string };

const NAV: NavItem[] = [
  { to: "/admin", label: "Operations", icon: LayoutDashboard, hint: "Orders, payments & credentials" },
  { to: "/admin/customers", label: "Customers", icon: Users, hint: "Per-user accounts & access" },
  { to: "/admin/plans", label: "Plan catalog", icon: Package, hint: "Add & edit plans" },
  { to: "/admin/settings", label: "Payment gateway", icon: Wallet, hint: "UPI, QR & bank details" },
  { to: "/admin/whm", label: "WHM server", icon: ServerCog, hint: "cPanel provisioning" },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText, hint: "Admin action history" },
  { to: "/insights", label: "Insights", icon: BarChart3, hint: "Revenue & growth" },
  { to: "/plan-rules", label: "Plan rules", icon: SlidersHorizontal, hint: "Recommendation engine" },
  { to: "/wa-templates", label: "WhatsApp", icon: MessageCircle, hint: "Message templates" },
];


/**
 * Admin-only application shell: persistent sidebar on desktop, slide-over on mobile.
 * Keeps every admin surface (orders, plans, gateway, WHM, insights) one click away.
 */
export function AdminShell({ title, subtitle, actions, children }: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const sidebar = (
    <div className="flex h-full flex-col gap-1 overflow-y-auto p-4">
      <Link to="/admin" className="mb-4 flex items-center gap-2.5 rounded-xl px-2 py-1.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-dark text-white">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-extrabold text-brand-dark">HyperHost</span>
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-brand">Admin console</span>
        </span>
      </Link>

      <nav aria-label="Admin sections" className="flex flex-col gap-1">
        {NAV.map((item) => {
          const active = pathname === item.to || (item.to !== "/admin" && pathname.startsWith(item.to));
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={`group flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                active
                  ? "bg-brand text-white shadow-sm"
                  : "text-ink-soft hover:bg-brand/5 hover:text-brand-dark"
              }`}
            >
              <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{item.label}</span>
                <span className={`block truncate text-[11px] ${active ? "text-white/75" : "text-ink-mute"}`}>{item.hint}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-2 pt-4">
        <Link
          to="/dashboard"
          className="flex items-center justify-between rounded-xl border border-hairline px-3 py-2 text-xs font-semibold text-ink-soft hover:bg-surface-muted"
        >
          Customer view <ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>
        <div className="rounded-xl bg-surface-muted p-3">
          <p className="truncate text-[11px] text-ink-mute">Signed in as</p>
          <p className="truncate text-xs font-bold text-brand-dark">{email || "—"}</p>
          <button
            onClick={signOut}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-2 text-xs font-bold text-ink-soft hover:bg-white/70"
          >
            <LogOut className="size-3.5" aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-surface-muted/40">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-hairline bg-white lg:block">
        {sidebar}
      </aside>

      {/* Mobile slide-over */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-brand-dark/40 backdrop-blur-sm"
          />
          <div role="dialog" aria-modal="true" aria-label="Admin navigation" className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl">
            <button
              onClick={() => setOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-3 grid size-11 place-items-center rounded-lg text-ink-soft hover:bg-surface-muted"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-hairline bg-white/90 backdrop-blur">
          <div className="mx-auto grid max-w-[1400px] grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto]">
            <button
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-hairline text-ink-soft hover:bg-surface-muted lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold text-brand-dark sm:text-xl">{title}</h1>
              {subtitle && <p className="truncate text-xs text-ink-mute">{subtitle}</p>}
            </div>
            {actions && (
              <div className="col-span-2 flex flex-wrap items-center gap-2 lg:col-span-1 lg:justify-end">{actions}</div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

/** Small pill button used in AdminShell header actions. */
export function ShellButton({ onClick, children, variant = "ghost" }: {
  onClick?: () => void; children: ReactNode; variant?: "ghost" | "solid";
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
        variant === "solid"
          ? "bg-brand-dark text-white hover:bg-brand"
          : "border border-hairline bg-white text-ink-soft hover:bg-surface-muted"
      }`}
    >
      {children}
    </button>
  );
}
