import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { bootstrapAdmin } from "@/lib/orders.functions";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { ShieldCheck } from "lucide-react";

const SearchSchema = z.object({ next: z.string().optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => SearchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Sign in — HyperHost Client Portal" },
      { name: "description", content: "Sign in to your HyperHost portal to manage hosting, VPS and domain services. Admins are routed to the operations console automatically." },
    ],
  }),
  component: AuthPage,
});

async function routeAfterLogin(userId: string): Promise<"admin" | "dashboard"> {
  try {
    const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    return data ? "admin" : "dashboard";
  } catch { return "dashboard"; }
}

function AuthPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const boot = useServerFn(bootstrapAdmin);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Ensure the admin account exists so the shared login can also service staff.
  useEffect(() => { boot({}).catch(() => { /* ignore */ }); }, [boot]);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const dest = await routeAfterLogin(data.user.id);
      navigate({ to: (next as any) || (dest === "admin" ? "/admin" : "/dashboard") });
    });
  }, [navigate, next]);

  async function afterAuth() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const dest = await routeAfterLogin(data.user.id);
    navigate({ to: (next as any) || (dest === "admin" ? "/admin" : "/dashboard") });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName },
          },
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      await afterAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auth failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) { setError(result.error.message); return; }
    if (result.redirected) return;
    await afterAuth();
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-md px-6 py-16 lg:px-8">
        <div className="rounded-2xl border border-hairline bg-white p-8 shadow-brand">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand">
            <ShieldCheck className="size-4" /> One login · Clients & Admin
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-brand-dark">
            {mode === "signin" ? "Sign in to HyperHost" : "Create your account"}
          </h1>
          <p className="mt-1 text-sm text-ink-mute">
            {mode === "signin"
              ? "Same login for clients and staff — admins are redirected automatically."
              : "Get access to your dashboard and credentials."}
          </p>

          <button
            onClick={handleGoogle}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
          >
            <svg className="size-4" viewBox="0 0 24 24"><path fill="#4285f4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2-1.9 3.3-4.7 3.3-8z"/><path fill="#34a853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .6-2.2 1-3.8 1-3 0-5.5-2-6.4-4.7H1.9v2.9C3.7 20.4 7.5 23 12 23z"/><path fill="#fbbc04" d="M5.6 13.9c-.2-.6-.4-1.3-.4-2s.1-1.4.4-2V7H1.9C1.2 8.5.8 10.2.8 12s.4 3.5 1.1 5l3.7-3z"/><path fill="#ea4335" d="M12 4.9c1.7 0 3.2.6 4.4 1.7l3.1-3.1C17.5 1.7 15 .8 12 .8 7.5.8 3.7 3.4 1.9 7l3.7 2.9C6.5 7.1 9 4.9 12 4.9z"/></svg>
            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-2 text-xs text-ink-mute">
            <div className="h-px flex-1 bg-hairline" /> or <div className="h-px flex-1 bg-hairline" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "signup" && (
              <input
                type="text" placeholder="Full name" required value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-hairline px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            )}
            <input
              type="email" placeholder="Email" required value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-hairline px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <input
              type="password" placeholder="Password (min 6)" required minLength={6} value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-hairline px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            {error && <div className="rounded-md bg-red-50 p-2 text-xs text-red-700">{error}</div>}
            <button
              type="submit" disabled={loading}
              className="w-full rounded-lg bg-brand-dark px-4 py-2.5 text-sm font-bold text-white hover:bg-brand disabled:opacity-50"
            >
              {loading ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-ink-mute">
            {mode === "signin" ? "Don't have an account? " : "Already have an account? "}
            <button onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="font-bold text-brand hover:underline">
              {mode === "signin" ? "Sign up" : "Sign in"}
            </button>
          </p>

          <p className="mt-6 text-center text-xs text-ink-mute">
            <Link to="/" className="hover:text-brand">← Back to home</Link>
          </p>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
