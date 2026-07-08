import { Link } from "@tanstack/react-router";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <div className="grid size-8 place-items-center rounded-lg bg-brand shadow-brand">
        <div className="size-3.5 rotate-45 rounded-[3px] bg-white" />
      </div>
      <span className={`text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-brand-dark"}`}>
        HyperHost
      </span>
    </Link>
  );
}

export function SiteNav() {
  return (
    <nav className="sticky top-0 z-50 border-b border-hairline bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 lg:px-8">
        <Logo />
        <div className="hidden items-center gap-7 md:flex">
          <Link to="/hosting" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">Web Hosting</Link>
          <Link to="/vps" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">Cloud VPS</Link>
          <Link to="/plan-finder" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">Plan Finder</Link>
          <Link to="/dns-guide" className="text-sm font-semibold text-ink-soft transition-colors hover:text-brand">DNS Guide</Link>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/auth" className="hidden text-sm font-semibold text-ink-soft transition-colors hover:text-brand sm:block">
            Login
          </Link>
          <Link
            to="/dashboard"
            className="rounded-full bg-brand-dark px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-brand"
          >
            Client Portal
          </Link>
        </div>
      </div>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-hairline bg-white">
      <div className="mx-auto max-w-7xl px-6 py-10 text-sm text-ink-mute lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} HyperHost. All rights reserved.</p>
          <div className="flex gap-5">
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
