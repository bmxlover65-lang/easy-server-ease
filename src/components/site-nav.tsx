import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, MessageCircle, LayoutDashboard, LogOut, User as UserIcon, ChevronDown } from "lucide-react";
import { WHATSAPP_HREF, WHATSAPP_DISPLAY } from "@/components/whatsapp-fab";
import { supabase } from "@/integrations/supabase/client";

function useSessionEmail() {
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setEmail(data.session?.user?.email ?? null);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setEmail(s?.user?.email ?? null);
    });
    return () => { mounted = false; sub.subscription.unsubscribe(); };
  }, []);
  return { email, ready, signedIn: !!email };
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="group flex items-center gap-2.5">
      <span className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-dark to-brand shadow-brand transition-transform group-hover:-rotate-6">
        <svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
          <path d="M12 2 L21 7 L21 17 L12 22 L3 17 L3 7 Z" />
          <path d="M12 22 L12 12" opacity="0.6" />
          <path d="M12 12 L3 7" opacity="0.6" />
          <path d="M12 12 L21 7" opacity="0.6" />
        </svg>
      </span>
      <span className={`text-lg font-extrabold tracking-tight sm:text-xl ${light ? "text-white" : "text-brand-dark"}`}>
        Hyper<span className="text-brand">Host</span>
      </span>
    </Link>
  );
}

const NAV_LINKS = [
  { to: "/hosting", label: "Web Hosting" },
  { to: "/vps", label: "Cloud VPS" },
  { to: "/plan-finder", label: "Plan Finder" },
  { to: "/dns-guide", label: "DNS Guide" },
] as const;

export function SiteNav() {
  const [open, setOpen] = useState(false);
  return (
    <nav className="sticky top-0 z-50 border-b border-hairline bg-white/85 backdrop-blur-md">
      <div className="container-page flex items-center justify-between py-3.5 sm:py-4">
        <Logo />
        <div className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="relative text-sm font-semibold text-ink-soft transition-colors hover:text-brand after:absolute after:bottom-[-6px] after:left-0 after:h-[2px] after:w-0 after:bg-brand after:transition-all hover:after:w-full"
            >
              {l.label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href={WHATSAPP_HREF}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-1.5 text-xs font-bold text-emerald-700 transition-all hover:bg-emerald-500 hover:text-white lg:inline-flex"
          >
            <MessageCircle className="size-3.5" /> WhatsApp
          </a>
          <Link to="/auth" className="hidden text-sm font-semibold text-ink-soft transition-colors hover:text-brand md:block">
            Login
          </Link>
          <Link
            to="/dashboard"
            className="rounded-full bg-brand-dark px-4 py-2 text-xs font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-brand hover:shadow-brand sm:px-5 sm:py-2.5 sm:text-sm"
          >
            Client Portal
          </Link>
          <button
            aria-label="Toggle menu"
            onClick={() => setOpen((o) => !o)}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-hairline text-brand-dark transition-colors hover:border-brand hover:text-brand md:hidden"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-hairline bg-white md:hidden">
          <div className="container-page flex flex-col py-2">
            {NAV_LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setOpen(false)}
                className="border-b border-hairline/60 py-3 text-sm font-semibold text-brand-dark last:border-0"
              >
                {l.label}
              </Link>
            ))}
            <Link to="/auth" onClick={() => setOpen(false)} className="py-3 text-sm font-semibold text-ink-soft">
              Login
            </Link>
            <a
              href={WHATSAPP_HREF}
              target="_blank"
              rel="noreferrer"
              className="mt-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-white shadow-md"
            >
              <MessageCircle className="size-4" /> Chat on WhatsApp
            </a>
            <div className="pt-1 text-center text-[10px] font-semibold uppercase tracking-wider text-ink-mute">
              WhatsApp only · calls not accepted
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-hairline bg-white">
      <div className="container-page py-10 text-sm text-ink-mute">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <Logo />
          <a
            href={WHATSAPP_HREF}
            target="_blank"
            rel="noreferrer"
            className="group inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-2 font-semibold text-emerald-700 transition-all hover:bg-emerald-500 hover:text-white"
          >
            <MessageCircle className="size-4" />
            <span>24×7 WhatsApp: {WHATSAPP_DISPLAY}</span>
          </a>
          <p className="text-center">© {new Date().getFullYear()} HyperHost. All rights reserved.</p>
          <div className="flex flex-wrap justify-center gap-4 sm:gap-5">
            <Link to="/hosting" className="transition-colors hover:text-brand">Hosting</Link>
            <Link to="/vps" className="transition-colors hover:text-brand">VPS</Link>
            <Link to="/dns-guide" className="transition-colors hover:text-brand">DNS</Link>
            <Link to="/auth" className="text-ink-mute/60 transition-colors hover:text-brand">Staff / Login</Link>
          </div>
        </div>
        <div className="mt-6 text-center text-[10.5px] font-semibold uppercase tracking-[0.16em] text-ink-mute/70">
          Support is WhatsApp-only — please chat instead of calling.
        </div>
      </div>
    </footer>
  );
}
