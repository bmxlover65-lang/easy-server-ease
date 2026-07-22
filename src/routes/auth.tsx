import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { bootstrapAdmin } from "@/lib/orders.functions";
import {
  ShieldCheck, Eye, EyeOff, Mail, Lock, User, ArrowRight,
  Server, Zap, Globe2, CheckCircle2, Sparkles, Loader2,
} from "lucide-react";

const SearchSchema = z.object({ next: z.string().optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => SearchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Sign in — HyperHost Client Portal" },
      { name: "description", content: "Sign in or create your HyperHost account to manage hosting, VPS and domain services. One login for clients and staff." },
      { property: "og:title", content: "Sign in — HyperHost" },
      { property: "og:description", content: "Access your HyperHost client portal — manage services, credentials, DNS and billing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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

function passwordScore(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string; tone: string } {
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  const map = [
    { label: "Too short", tone: "bg-rose-500" },
    { label: "Weak", tone: "bg-orange-500" },
    { label: "Okay", tone: "bg-amber-500" },
    { label: "Strong", tone: "bg-emerald-500" },
    { label: "Excellent", tone: "bg-emerald-600" },
  ] as const;
  const idx = Math.min(s, 4) as 0 | 1 | 2 | 3 | 4;
  return { score: idx, ...map[idx] };
}

function AuthPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const boot = useServerFn(bootstrapAdmin);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => { boot({}).catch(() => { /* ignore */ }); }, [boot]);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const dest = await routeAfterLogin(data.user.id);
      navigate({ to: (next as any) || (dest === "admin" ? "/admin" : "/dashboard") });
    });
  }, [navigate, next]);

  const pwMeter = useMemo(() => passwordScore(password), [password]);

  async function afterAuth() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const dest = await routeAfterLogin(data.user.id);
    navigate({ to: (next as any) || (dest === "admin" ? "/admin" : "/dashboard") });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === "signup" && !agree) {
      setError("Please accept the Terms & Privacy Policy to continue.");
      return;
    }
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
    setGoogleLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) { setError(result.error.message); return; }
      if (result.redirected) return;
      await afterAuth();
    } finally {
      setGoogleLoading(false);
    }
  }

  const isSignIn = mode === "signin";

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0A1628] text-white">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 top-[-10%] size-[520px] rounded-full bg-brand/30 blur-[140px]" />
        <div className="absolute -right-32 bottom-[-15%] size-[520px] rounded-full bg-emerald-400/20 blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.4) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
      </div>

      <div className="relative mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
        {/* LEFT — brand / trust panel */}
        <aside className="relative hidden flex-col justify-between px-10 py-10 lg:flex xl:px-14 xl:py-12">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15 backdrop-blur-sm">
              <Server className="size-5 text-brand" />
            </span>
            <span className="text-lg font-extrabold tracking-tight">HyperHost</span>
          </Link>

          <div className="max-w-lg">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white/80">
              <Sparkles className="size-3 text-brand" /> Enterprise Hosting · India
            </div>
            <h2 className="mt-5 text-4xl font-black leading-[1.05] tracking-tight xl:text-[42px]">
              Fast, reliable & <span className="text-brand">developer-first</span> hosting.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-white/70">
              One portal for VPS, cloud & shared hosting. Instant credentials, live status,
              and human support on WhatsApp — 24×7.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-3">
              {[
                { icon: Zap, k: "99.99%", v: "Uptime SLA" },
                { icon: Globe2, k: "Mumbai", v: "Low-latency" },
                { icon: ShieldCheck, k: "Free SSL", v: "+ DDoS shield" },
                { icon: Server, k: "NVMe SSD", v: "LiteSpeed cache" },
              ].map((f) => (
                <div key={f.k} className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                  <f.icon className="size-4 text-brand" />
                  <div className="mt-2 text-sm font-bold">{f.k}</div>
                  <div className="text-[11px] text-white/60">{f.v}</div>
                </div>
              ))}
            </div>

            <ul className="mt-8 space-y-2.5 text-sm text-white/80">
              {[
                "Instant deployment after payment verification",
                "Root SSH access on all VPS tiers",
                "One-click WordPress, Node, Docker stacks",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" /> {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-3 text-xs text-white/50">
            <div className="flex -space-x-2">
              {["#22d3ee", "#a78bfa", "#34d399"].map((c) => (
                <span key={c} className="size-6 rounded-full border-2 border-[#0A1628]" style={{ background: c }} />
              ))}
            </div>
            <span>Trusted by <b className="text-white/90">2,400+</b> businesses across India</span>
          </div>
        </aside>

        {/* RIGHT — form panel */}
        <main className="flex items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-md">
            {/* Mobile brand */}
            <Link to="/" className="mb-6 inline-flex items-center gap-2 lg:hidden">
              <span className="grid size-9 place-items-center rounded-lg bg-white/10 ring-1 ring-white/15">
                <Server className="size-4 text-brand" />
              </span>
              <span className="text-base font-extrabold">HyperHost</span>
            </Link>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-8">
              {/* Tab switcher */}
              <div className="relative grid grid-cols-2 rounded-xl bg-white/5 p-1 text-sm font-semibold ring-1 ring-white/10">
                <span
                  aria-hidden
                  className="absolute inset-y-1 w-[calc(50%-4px)] rounded-lg bg-white text-brand-dark shadow-sm transition-transform duration-300"
                  style={{ transform: isSignIn ? "translateX(4px)" : "translateX(calc(100% + 4px))" }}
                />
                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className={`relative z-10 rounded-lg py-2 transition-colors ${isSignIn ? "text-brand-dark" : "text-white/70 hover:text-white"}`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => setMode("signup")}
                  className={`relative z-10 rounded-lg py-2 transition-colors ${!isSignIn ? "text-brand-dark" : "text-white/70 hover:text-white"}`}
                >
                  Create account
                </button>
              </div>

              <div className="mt-6">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                  <ShieldCheck className="size-3" /> One login · Clients & Admin
                </div>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
                  {isSignIn ? "Welcome back" : "Create your account"}
                </h1>
                <p className="mt-1 text-sm text-white/60">
                  {isSignIn
                    ? "Sign in to manage your hosting & VPS services."
                    : "Get instant access to your dashboard, credentials & DNS tools."}
                </p>
              </div>

              {/* Google */}
              <button
                onClick={handleGoogle}
                disabled={googleLoading}
                className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#1a1a1a] transition-all hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-60"
              >
                {googleLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <svg className="size-4" viewBox="0 0 24 24"><path fill="#4285f4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2-1.9 3.3-4.7 3.3-8z"/><path fill="#34a853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .6-2.2 1-3.8 1-3 0-5.5-2-6.4-4.7H1.9v2.9C3.7 20.4 7.5 23 12 23z"/><path fill="#fbbc04" d="M5.6 13.9c-.2-.6-.4-1.3-.4-2s.1-1.4.4-2V7H1.9C1.2 8.5.8 10.2.8 12s.4 3.5 1.1 5l3.7-3z"/><path fill="#ea4335" d="M12 4.9c1.7 0 3.2.6 4.4 1.7l3.1-3.1C17.5 1.7 15 .8 12 .8 7.5.8 3.7 3.4 1.9 7l3.7 2.9C6.5 7.1 9 4.9 12 4.9z"/></svg>
                )}
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                <div className="h-px flex-1 bg-white/10" /> or use email <div className="h-px flex-1 bg-white/10" />
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {!isSignIn && (
                  <Field icon={User} label="Full name">
                    <input
                      type="text" placeholder="Rahul Sharma" required value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-transparent text-sm text-white placeholder:text-white/35 outline-none"
                    />
                  </Field>
                )}
                <Field icon={Mail} label="Email address">
                  <input
                    type="email" placeholder="you@company.com" required value={email} autoComplete="email"
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-transparent text-sm text-white placeholder:text-white/35 outline-none"
                  />
                </Field>
                <Field
                  icon={Lock}
                  label="Password"
                  trailing={
                    <button
                      type="button" onClick={() => setShowPw((v) => !v)}
                      className="text-white/50 transition-colors hover:text-white"
                      aria-label={showPw ? "Hide password" : "Show password"}
                    >
                      {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  }
                >
                  <input
                    type={showPw ? "text" : "password"}
                    placeholder={isSignIn ? "Your password" : "Create a strong password"}
                    required minLength={6} value={password}
                    autoComplete={isSignIn ? "current-password" : "new-password"}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-transparent text-sm text-white placeholder:text-white/35 outline-none"
                  />
                </Field>

                {!isSignIn && password.length > 0 && (
                  <div>
                    <div className="flex gap-1">
                      {[0, 1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className={`h-1 flex-1 rounded-full transition-colors ${i < pwMeter.score ? pwMeter.tone : "bg-white/10"}`}
                        />
                      ))}
                    </div>
                    <div className="mt-1 text-[11px] text-white/50">
                      Password strength: <span className="font-semibold text-white/80">{pwMeter.label}</span>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs">
                  {isSignIn ? (
                    <>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-white/70">
                        <input
                          type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                          className="size-3.5 rounded border-white/20 bg-white/5 accent-brand"
                        />
                        Remember me
                      </label>
                      <button type="button" className="font-semibold text-brand hover:underline">
                        Forgot password?
                      </button>
                    </>
                  ) : (
                    <label className="inline-flex cursor-pointer items-start gap-2 text-white/70">
                      <input
                        type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}
                        className="mt-0.5 size-3.5 rounded border-white/20 bg-white/5 accent-brand"
                      />
                      <span>
                        I agree to the <a className="font-semibold text-brand hover:underline" href="#">Terms</a> &{" "}
                        <a className="font-semibold text-brand hover:underline" href="#">Privacy Policy</a>.
                      </span>
                    </label>
                  )}
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-200">
                    <span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-rose-400" />
                    {error}
                  </div>
                )}

                <button
                  type="submit" disabled={loading}
                  className="group mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-brand-dark px-4 py-3 text-sm font-bold text-white shadow-lg shadow-brand/30 transition-all hover:-translate-y-0.5 hover:shadow-brand/50 disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {loading ? (
                    <><Loader2 className="size-4 animate-spin" /> Please wait…</>
                  ) : (
                    <>
                      {isSignIn ? "Sign in to portal" : "Create my account"}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-5 text-center text-sm text-white/60">
                {isSignIn ? "New to HyperHost? " : "Already have an account? "}
                <button
                  onClick={() => { setError(null); setMode(isSignIn ? "signup" : "signin"); }}
                  className="font-bold text-brand hover:underline"
                >
                  {isSignIn ? "Create a free account" : "Sign in instead"}
                </button>
              </p>
            </div>

            <p className="mt-6 text-center text-xs text-white/40">
              <Link to="/" className="hover:text-white/80">← Back to homepage</Link>
              <span className="mx-2">·</span>
              <a href="https://wa.me/919065210128" target="_blank" rel="noreferrer" className="hover:text-white/80">
                Need help? WhatsApp us
              </a>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}

function Field({
  icon: Icon, label, children, trailing,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <label className="group block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-white/50">{label}</span>
      <span className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 transition-colors focus-within:border-brand focus-within:bg-white/[0.06] focus-within:ring-2 focus-within:ring-brand/25">
        <Icon className="size-4 shrink-0 text-white/40 group-focus-within:text-brand" />
        {children}
        {trailing}
      </span>
    </label>
  );
}
