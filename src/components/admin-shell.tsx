import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAdminAccess } from "@/lib/use-admin-access";
import { CAPABILITY_LABEL, ROLE_LABEL, type Capability } from "@/lib/admin-roles";
import {
  LayoutDashboard, Package, Wallet, ServerCog, BarChart3, SlidersHorizontal,
  MessageCircle, TicketPercent, Coins, LogOut, Menu, X, ShieldCheck, ExternalLink, Users, ScrollText, Lock,
} from "lucide-react";

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; hint: string; cap: Capability };

const NAV: NavItem[] = [
  { to: "/admin", label: "Operations", icon: LayoutDashboard, hint: "Orders & payments", cap: "operations" },
  { to: "/admin/wallet", label: "Wallet top-ups", icon: Coins, hint: "USDT credit requests", cap: "operations" },
  { to: "/admin/customers", label: "Customers", icon: Users, hint: "Accounts & services", cap: "customers" },
  { to: "/admin/plans", label: "Plan catalog", icon: Package, hint: "Add & edit plans", cap: "plans" },
  { to: "/admin/promos", label: "Promo codes", icon: TicketPercent, hint: "Discounts at checkout", cap: "promos" },
  { to: "/admin/settings", label: "Payment gateway", icon: Wallet, hint: "UPI, QR & bank details", cap: "gateway" },
  { to: "/admin/whm", label: "WHM server", icon: ServerCog, hint: "cPanel provisioning", cap: "whm" },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText, hint: "Every admin action", cap: "audit" },
  { to: "/insights", label: "Insights", icon: BarChart3, hint: "Revenue & growth", cap: "insights" },
  { to: "/plan-rules", label: "Plan rules", icon: SlidersHorizontal, hint: "Recommendation engine", cap: "planRules" },
  { to: "/wa-templates", label: "WhatsApp", icon: MessageCircle, hint: "Message templates", cap: "whatsapp" },
];

/**
 * Admin-only application shell: persistent sidebar on desktop, slide-over on mobile.
 * Navigation and page content are both gated by the signed-in staff member's roles.
 */
export function AdminShell({ title, subtitle, actions, capability, children }: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Capability required to view this page. Omit for pages any staff member may see. */
  capability?: Capability;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const access = useAdminAccess();

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Drawer open: stop the page behind it from scrolling.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const visibleNav = NAV.filter((i) => access.can(i.cap));

  const sidebar = (
    <div className="flex h-full flex-col gap-1 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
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
        {visibleNav.map((item) => {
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
        {!access.loading && visibleNav.length === 0 && (
          <p className="rounded-xl bg-surface-muted p-3 text-xs text-ink-mute">No admin sections assigned to your role.</p>
        )}
      </nav>

      <div className="mt-auto space-y-2 pt-4">
        <Link
          to="/dashboard"
          className="flex min-h-11 items-center justify-between rounded-xl border border-hairline px-3 py-2 text-xs font-semibold text-ink-soft hover:bg-surface-muted"
        >
          Customer view <ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>
        <div className="rounded-xl bg-surface-muted p-3">
          <p className="truncate text-[11px] text-ink-mute">Signed in as</p>
          <p className="truncate text-xs font-bold text-brand-dark">{access.email || "—"}</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {access.roles.map((r) => (
              <span key={r} className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-dark">
                {ROLE_LABEL[r]}
              </span>
            ))}
          </div>
          <button
            onClick={signOut}
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-2 text-xs font-bold text-ink-soft hover:bg-white/70"
          >
            <LogOut className="size-3.5" aria-hidden="true" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );

  const denied = !access.loading && (!access.staff || (capability ? !access.can(capability) : false));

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
        {/* Phones/tablets: only the title row stays pinned; page actions scroll away so they never cover content. */}
        <header className="max-lg:contents lg:sticky lg:top-0 lg:z-20 lg:border-b lg:border-hairline lg:bg-white/90 lg:backdrop-blur">
          <div className="max-lg:contents lg:mx-auto lg:grid lg:max-w-[1400px] lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-3 lg:px-6 lg:py-3">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 max-lg:sticky max-lg:top-0 max-lg:z-20 max-lg:border-b max-lg:border-hairline max-lg:bg-white/95 max-lg:px-4 max-lg:py-2.5 max-lg:pt-[calc(0.625rem+env(safe-area-inset-top))] max-lg:backdrop-blur sm:max-lg:px-6 lg:block lg:min-w-0">
              <button
                onClick={() => setOpen(true)}
                aria-label="Open navigation"
                aria-expanded={open}
                className="grid size-11 shrink-0 place-items-center rounded-xl border border-hairline text-ink-soft hover:bg-surface-muted lg:hidden"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-extrabold text-brand-dark sm:text-xl">{title}</h1>
                {subtitle && <p className="text-xs text-ink-mute max-lg:line-clamp-2 lg:truncate">{subtitle}</p>}
              </div>
            </div>
            {!denied && actions && (
              <div className="flex flex-wrap items-center gap-2 max-lg:border-b max-lg:border-hairline max-lg:bg-white max-lg:px-4 max-lg:py-2.5 sm:max-lg:px-6 lg:justify-end">{actions}</div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-[1400px] px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:py-8">
          {access.loading && <p className="py-16 text-center text-sm text-ink-mute">Checking your access…</p>}
          {denied && <AccessDenied capability={capability} onOut={signOut} staff={access.staff} />}
          {!access.loading && !denied && children}
        </main>
      </div>
    </div>
  );
}

function AccessDenied({ capability, staff, onOut }: { capability?: Capability; staff: boolean; onOut: () => void }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-hairline bg-white p-8 text-center shadow-sm">
      <span className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-red-50 text-red-600">
        <Lock className="size-6" aria-hidden="true" />
      </span>
      <h2 className="text-base font-extrabold text-brand-dark">
        {staff ? "You don't have access to this section" : "Admin access required"}
      </h2>
      <p className="mt-1.5 text-sm text-ink-mute">
        {staff
          ? `Your role doesn't include “${capability ? CAPABILITY_LABEL[capability] : "this area"}”. Ask an owner to grant it.`
          : "This account isn't a HyperHost staff account."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link to="/dashboard" className="rounded-xl bg-brand-dark px-4 py-2.5 text-sm font-bold text-white hover:bg-brand">
          Go to dashboard
        </Link>
        <button onClick={onOut} className="rounded-xl border border-hairline px-4 py-2.5 text-sm font-bold text-ink-soft hover:bg-surface-muted">
          Sign out
        </button>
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
