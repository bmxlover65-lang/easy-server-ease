import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { bootstrapAdmin } from "@/lib/orders.functions";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { ShieldCheck, Loader2, KeyRound } from "lucide-react";

export const Route = createFileRoute("/admin-login")({
  head: () => ({ meta: [{ title: "Admin Login — HyperHost" }] }),
  component: AdminLogin,
});

function AdminLogin() {
  const navigate = useNavigate();
  const boot = useServerFn(bootstrapAdmin);
  const [email, setEmail] = useState("hyperadmin@gmail.com");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booted, setBooted] = useState(false);

  // Idempotent: guarantees the admin account exists before first sign-in.
  useEffect(() => {
    boot({}).then(() => setBooted(true)).catch(() => setBooted(true));
  }, [boot]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate({ to: "/admin" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-md px-6 py-16 lg:px-8">
        <div className="rounded-2xl border-2 border-brand/30 bg-white p-8 shadow-brand">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand">
            <ShieldCheck className="size-4" /> Staff-only
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-brand-dark">HyperHost Admin</h1>
          <p className="mt-1 text-sm text-ink-mute">Sign in to manage orders and payments.</p>

          {!booted && (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-surface-muted px-3 py-2 text-xs text-ink-mute">
              <Loader2 className="size-3 animate-spin" /> Preparing admin account…
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-3">
            <label className="block">
              <span className="text-xs font-bold uppercase text-ink-mute">Admin email</span>
              <input
                type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-hairline px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase text-ink-mute">Password</span>
              <div className="relative mt-1">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-mute" />
                <input
                  type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-hairline pl-9 pr-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </label>
            {error && <div className="rounded-md bg-red-50 p-2 text-xs text-red-700">{error}</div>}
            <button
              type="submit" disabled={loading || !booted}
              className="w-full rounded-lg bg-brand-dark px-4 py-2.5 text-sm font-bold text-white hover:bg-brand disabled:opacity-50"
            >
              {loading ? "Signing in…" : "Sign in to admin"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-mute">
            <Link to="/" className="hover:text-brand">← Back to site</Link>
          </p>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
