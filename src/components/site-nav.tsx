import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X, Phone } from "lucide-react";

export const SUPPORT_PHONE = "+91 90652 10128";
export const SUPPORT_PHONE_HREF = "tel:+919065210128";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <div className="grid size-8 place-items-center rounded-lg bg-brand shadow-brand">
        <div className="size-3.5 rotate-45 rounded-[3px] bg-white" />
      </div>
      <span className={`text-lg font-extrabold tracking-tight sm:text-xl ${light ? "text-white" : "text-brand-dark"}`}>
        HyperHost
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
            <Link key={l.to} to={l.to} className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">
              {l.label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <a href={SUPPORT_PHONE_HREF} className="hidden items-center gap-1.5 text-sm font-semibold text-ink-soft transition-colors hover:text-brand lg:inline-flex">
            <Phone className="size-3.5" /> {SUPPORT_PHONE}
          </a>
          <Link to="/auth" className="hidden text-sm font-semibold text-ink-soft transition-colors hover:text-brand md:block">
            Login
          </Link>
          <Link
            to="/dashboard"
            className="rounded-full bg-brand-dark px-4 py-2 text-xs font-bold text-white transition-all hover:bg-brand sm:px-5 sm:py-2.5 sm:text-sm"
          >
            Client Portal
          </Link>
          <button
            aria-label="Toggle menu"
            onClick={() => setOpen((o) => !o)}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-hairline text-brand-dark md:hidden"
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
            <a href={SUPPORT_PHONE_HREF} className="flex items-center gap-2 py-3 text-sm font-semibold text-brand">
              <Phone className="size-4" /> {SUPPORT_PHONE}
            </a>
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
          <a href={SUPPORT_PHONE_HREF} className="inline-flex items-center gap-2 font-semibold text-brand-dark hover:text-brand">
            <Phone className="size-4" /> 24×7 Support: {SUPPORT_PHONE}
          </a>
          <p className="text-center">© {new Date().getFullYear()} HyperHost. All rights reserved.</p>
          <div className="flex flex-wrap justify-center gap-4 sm:gap-5">
            <Link to="/hosting" className="hover:text-brand">Hosting</Link>
            <Link to="/vps" className="hover:text-brand">VPS</Link>
            <Link to="/dns-guide" className="hover:text-brand">DNS</Link>
            <Link to="/admin-login" className="text-ink-mute/60 hover:text-brand">Staff</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
