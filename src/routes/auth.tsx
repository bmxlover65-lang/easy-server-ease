import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { bootstrapAdmin } from "@/lib/orders.functions";
import {
  SESSION_DURATIONS, setSessionExpiry, enforceSessionExpiry,
  type SessionDurationId,
} from "@/lib/session-duration";
import {
  Eye, EyeOff, Mail, Lock, User, ArrowRight, ArrowUpRight,
  CheckCircle2, Loader2, KeyRound, ArrowLeft, AlertCircle,
  Terminal, Command, Clock, ChevronDown,
} from "lucide-react";

const SearchSchema = z.object({ next: z.string().optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => SearchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Sign in — HyperHost Client Portal" },
      { name: "description", content: "Sign in or create your HyperHost account to manage hosting, VPS and domain services." },
      { property: "og:title", content: "Sign in — HyperHost" },
      { property: "og:description", content: "Access your HyperHost client portal — manage services, credentials, DNS and billing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "verify" | "forgot";

const emailSchema = z.string().trim().email("Please enter a valid email address");
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");
const nameSchema = z.string().trim().min(2, "Please enter your full name").max(80);

async function routeAfterLogin(userId: string): Promise<"admin" | "dashboard"> {
  try {
    const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    return data ? "admin" : "dashboard";
  } catch { return "dashboard"; }
}

function passwordScore(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  const map = [
    { label: "too_short", tone: "bg-rose-500", text: "text-rose-600" },
    { label: "weak", tone: "bg-orange-500", text: "text-orange-600" },
    { label: "okay", tone: "bg-amber-500", text: "text-amber-600" },
    { label: "strong", tone: "bg-emerald-500", text: "text-emerald-600" },
    { label: "excellent", tone: "bg-emerald-600", text: "text-emerald-700" },
  ] as const;
  const idx = Math.min(s, 4) as 0 | 1 | 2 | 3 | 4;
  return { score: idx, ...map[idx] };
}

function friendlyAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Incorrect email or password. Please try again.";
  if (m.includes("email not confirmed")) return "Please verify your email first. Check the code we sent you.";
  if (m.includes("user already registered")) return "An account with this email already exists. Try signing in.";
  if (m.includes("rate limit") || m.includes("over_email_send_rate_limit")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("token has expired") || m.includes("otp_expired")) return "That code expired. Please resend a new one.";
  if (m.includes("invalid") && m.includes("token")) return "Invalid verification code. Please check and try again.";
  if (m.includes("password") && m.includes("short")) return "Password is too short.";
  return msg;
}

function AuthPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const boot = useServerFn(bootstrapAdmin);

  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");

  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [duration, setDuration] = useState<SessionDurationId>("7d");
  const [durationOpen, setDurationOpen] = useState(false);
  const [agree, setAgree] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // separate loading states so every button disables independently
  const [signingIn, setSigningIn] = useState(false);
  const [signingUp, setSigningUp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [forgotting, setForgotting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const anyBusy =
    signingIn || signingUp || verifying || resending || forgotting || googleLoading;

  useEffect(() => { boot({}).catch(() => { /* ignore */ }); }, [boot]);

  useEffect(() => {
    (async () => {
      const expired = await enforceSessionExpiry();
      if (expired) return;
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      const dest = await routeAfterLogin(data.user.id);
      navigate({ to: (next as any) || (dest === "admin" ? "/admin" : "/dashboard") });
    })();
  }, [navigate, next]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const pwMeter = useMemo(() => passwordScore(password), [password]);
  const currentDuration = SESSION_DURATIONS.find((d) => d.id === duration) ?? SESSION_DURATIONS[2];

  function clearMessages() { setError(null); setNotice(null); setFieldErrors({}); }
  function switchMode(m: Mode) { if (anyBusy) return; clearMessages(); setMode(m); }

  async function afterAuth() {
    setSessionExpiry(remember ? duration : "session");
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const dest = await routeAfterLogin(data.user.id);
    navigate({ to: (next as any) || (dest === "admin" ? "/admin" : "/dashboard") });
  }

  function validate(fields: { email?: boolean; password?: boolean; name?: boolean }): boolean {
    const errs: Record<string, string> = {};
    if (fields.email) {
      const r = emailSchema.safeParse(email);
      if (!r.success) errs.email = r.error.issues[0].message;
    }
    if (fields.password) {
      const r = passwordSchema.safeParse(password);
      if (!r.success) errs.password = r.error.issues[0].message;
    }
    if (fields.name) {
      const r = nameSchema.safeParse(fullName);
      if (!r.success) errs.name = r.error.issues[0].message;
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (anyBusy) return;
    clearMessages();
    if (!validate({ email: true })) return;
    if (!password) { setFieldErrors({ password: "Please enter your password" }); return; }
    setSigningIn(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await afterAuth();
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Sign-in failed"));
    } finally { setSigningIn(false); }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    if (anyBusy) return;
    clearMessages();
    if (!validate({ email: true, password: true, name: true })) return;
    if (!agree) { setError("Please accept the Terms & Privacy Policy to continue."); return; }
    setSigningUp(true);
    try {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth`,
          data: { full_name: fullName },
        },
      });
      if (error) throw error;
      setNotice(`We sent a 6-digit verification code to ${email}. Enter it below to activate your account.`);
      setMode("verify");
      setResendCooldown(45);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Sign-up failed"));
    } finally { setSigningUp(false); }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (anyBusy) return;
    clearMessages();
    const code = otp.trim();
    if (!/^\d{6}$/.test(code)) { setFieldErrors({ otp: "Enter the 6-digit code from your email" }); return; }
    setVerifying(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
      if (error) throw error;
      await afterAuth();
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Verification failed"));
    } finally { setVerifying(false); }
  }

  async function handleResendCode() {
    if (anyBusy || resendCooldown > 0) return;
    clearMessages();
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      setNotice(`A new verification code has been sent to ${email}.`);
      setResendCooldown(45);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Could not resend code"));
    } finally { setResending(false); }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    if (anyBusy) return;
    clearMessages();
    if (!validate({ email: true })) return;
    setForgotting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setNotice(`If an account exists for ${email}, we've sent a password reset link. Please check your inbox.`);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Could not send reset email"));
    } finally { setForgotting(false); }
  }

  async function handleGoogle() {
    if (anyBusy) return;
    clearMessages();
    setGoogleLoading(true);
    try {
      setSessionExpiry(remember ? duration : "session");
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result.error) { setError(result.error.message); return; }
      if (result.redirected) return;
      await afterAuth();
    } finally { setGoogleLoading(false); }
  }

  const isSignIn = mode === "signin";
  const isSignUp = mode === "signup";
  const isVerify = mode === "verify";
  const isForgot = mode === "forgot";

  return (
    <div className="relative min-h-screen overflow-hidden bg-white text-ink">
      {/* Editorial grid + gradient wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in oklab, var(--hairline) 60%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--hairline) 60%, transparent) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 90% 60% at 50% 40%, black, transparent 75%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
        style={{ background: "radial-gradient(closest-side, color-mix(in oklab, var(--brand) 35%, transparent), transparent)" }}
      />

      {/* Top rail */}
      <header className="relative z-10 border-b border-hairline/70 bg-white/70 backdrop-blur">
        <div className="container-page flex h-14 items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-md bg-brand-dark text-white">
              <span className="font-mono text-[11px] font-bold">HH</span>
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink-mute">
              hyperhost <span className="text-ink/30">/</span> <span className="text-ink">portal</span>
            </span>
          </Link>
          <div className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-widest text-ink-mute">
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
              secure · TLS 1.3
            </span>
            <Link to="/" className="inline-flex items-center gap-1 hover:text-ink">
              <ArrowLeft className="size-3" /> back to site
            </Link>
          </div>
        </div>
      </header>

      <main className="container-page relative z-10 grid grid-cols-1 items-stretch gap-10 py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-16">
        {/* LEFT — editorial "console" */}
        <aside className="hidden lg:flex flex-col justify-between">
          <div>
            <p className="eyebrow">01 — Client Console</p>
            <h1 className="mt-4 text-[64px] leading-[0.95] tracking-[-0.035em] text-brand-dark">
              <span className="font-extrabold">Sign in.</span>{" "}
              <span className="serif-accent text-brand">Deploy in seconds.</span>
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-ink-soft">
              A single portal for every VPS, cPanel host and domain in your account.
              Provisioning, credentials, DNS and invoices — all in one crafted workspace.
            </p>
          </div>

          {/* Terminal mock */}
          <div className="mt-10 overflow-hidden rounded-2xl border border-hairline bg-brand-dark text-white shadow-[0_30px_60px_-30px_rgba(15,23,42,0.5)]">
            <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-4 py-2.5">
              <span className="size-2.5 rounded-full bg-rose-400/80" />
              <span className="size-2.5 rounded-full bg-amber-400/80" />
              <span className="size-2.5 rounded-full bg-emerald-400/80" />
              <span className="ml-3 font-mono text-[11px] uppercase tracking-widest text-white/50">
                hyperhost@mumbai-1 — zsh
              </span>
              <span className="ml-auto inline-flex items-center gap-1 font-mono text-[10px] text-white/40">
                <Terminal className="size-3" /> live
              </span>
            </div>
            <div className="space-y-2 p-5 font-mono text-[12.5px] leading-relaxed">
              <div><span className="text-emerald-400">$</span> <span className="text-white/70">hh</span> auth login <span className="text-white/40">--portal</span></div>
              <div className="text-white/50">→ verifying credentials …</div>
              <div className="text-white/50">→ loading services (3 active) …</div>
              <div className="text-emerald-300">✓ session ready · 27ms</div>
              <div className="mt-3 rounded-md bg-white/5 p-3 ring-1 ring-white/10">
                <div className="text-white/40">// snapshot</div>
                <div><span className="text-brand-accent">vps.mumbai-1</span> <span className="text-white/40">→</span> running · 6 vCPU · 32 GB</div>
                <div><span className="text-brand-accent">host.shared-04</span> <span className="text-white/40">→</span> active · cPanel · SSL ok</div>
                <div><span className="text-brand-accent">dns.zone</span> <span className="text-white/40">→</span> 12 records · propagated</div>
              </div>
              <div><span className="text-emerald-400">$</span> <span className="animate-pulse text-white/60">▍</span></div>
            </div>
          </div>

          {/* Meta strip */}
          <div className="mt-8 grid grid-cols-3 gap-3 font-mono text-[10.5px] uppercase tracking-widest text-ink-mute">
            {[
              { k: "uptime", v: "99.99%" },
              { k: "region", v: "IN · BOM" },
              { k: "support", v: "24 × 7" },
            ].map((m) => (
              <div key={m.k} className="rounded-lg border border-hairline bg-white/60 p-3">
                <div>{m.k}</div>
                <div className="mt-1 text-sm font-bold not-italic tracking-normal text-ink">{m.v}</div>
              </div>
            ))}
          </div>
        </aside>

        {/* RIGHT — form */}
        <section className="flex items-start justify-center lg:justify-end">
          <div className="w-full max-w-[440px]">
            {/* Corner-bracketed card */}
            <div className="relative">
              <Corner className="-left-2 -top-2" pos="tl" />
              <Corner className="-right-2 -top-2" pos="tr" />
              <Corner className="-bottom-2 -left-2" pos="bl" />
              <Corner className="-bottom-2 -right-2" pos="br" />

              <div className="rounded-2xl border border-hairline bg-white/95 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_30px_60px_-30px_rgba(15,23,42,0.25)] backdrop-blur sm:p-8">
                {/* Mode label */}
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-ink-mute">
                    {isSignIn && "// session · sign_in"}
                    {isSignUp && "// account · create"}
                    {isVerify && "// account · verify_otp"}
                    {isForgot && "// account · recover"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-hairline px-2 py-0.5 font-mono text-[10px] text-ink-mute">
                    <Command className="size-3" /> ↵
                  </span>
                </div>

                <h2 className="mt-3 text-[28px] font-extrabold leading-[1.05] tracking-tight text-ink">
                  {isSignIn && <>Welcome back to <span className="serif-accent text-brand">HyperHost</span>.</>}
                  {isSignUp && <>Create your <span className="serif-accent text-brand">client account</span>.</>}
                  {isVerify && <>Verify your <span className="serif-accent text-brand">email</span>.</>}
                  {isForgot && <>Reset your <span className="serif-accent text-brand">password</span>.</>}
                </h2>
                <p className="mt-1.5 text-[13.5px] text-ink-mute">
                  {isSignIn && "Access services, credentials, invoices and DNS."}
                  {isSignUp && "Instant dashboard, credentials & one-click WhatsApp support."}
                  {isVerify && <>Enter the 6-digit code sent to <span className="font-mono text-ink">{email || "your inbox"}</span>.</>}
                  {isForgot && "We'll email a secure link to set a new password."}
                </p>

                {/* Tabs */}
                {(isSignIn || isSignUp) && (
                  <div className="relative mt-6 grid grid-cols-2 rounded-lg bg-surface p-1 text-[13px] font-semibold ring-1 ring-hairline">
                    <span
                      aria-hidden
                      className="absolute inset-y-1 w-[calc(50%-4px)] rounded-md bg-white shadow-sm ring-1 ring-hairline transition-transform duration-300"
                      style={{ transform: isSignIn ? "translateX(4px)" : "translateX(calc(100% + 4px))" }}
                    />
                    <button type="button" disabled={anyBusy} onClick={() => switchMode("signin")}
                      className={`relative z-10 rounded-md py-2 transition-colors disabled:cursor-not-allowed ${isSignIn ? "text-ink" : "text-ink-mute hover:text-ink"}`}>
                      Sign in
                    </button>
                    <button type="button" disabled={anyBusy} onClick={() => switchMode("signup")}
                      className={`relative z-10 rounded-md py-2 transition-colors disabled:cursor-not-allowed ${isSignUp ? "text-ink" : "text-ink-mute hover:text-ink"}`}>
                      Create account
                    </button>
                  </div>
                )}

                {(isSignIn || isSignUp) && (
                  <>
                    <button onClick={handleGoogle} disabled={anyBusy}
                      className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-hairline bg-white px-4 py-2.5 text-[13.5px] font-semibold text-ink transition-all hover:bg-surface hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-60">
                      {googleLoading ? <Loader2 className="size-4 animate-spin" /> : (
                        <svg className="size-4" viewBox="0 0 24 24"><path fill="#4285f4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2-1.9 3.3-4.7 3.3-8z"/><path fill="#34a853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .6-2.2 1-3.8 1-3 0-5.5-2-6.4-4.7H1.9v2.9C3.7 20.4 7.5 23 12 23z"/><path fill="#fbbc04" d="M5.6 13.9c-.2-.6-.4-1.3-.4-2s.1-1.4.4-2V7H1.9C1.2 8.5.8 10.2.8 12s.4 3.5 1.1 5l3.7-3z"/><path fill="#ea4335" d="M12 4.9c1.7 0 3.2.6 4.4 1.7l3.1-3.1C17.5 1.7 15 .8 12 .8 7.5.8 3.7 3.4 1.9 7l3.7 2.9C6.5 7.1 9 4.9 12 4.9z"/></svg>
                      )}
                      {googleLoading ? "Redirecting to Google…" : "Continue with Google"}
                    </button>
                    <div className="my-5 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-mute/70">
                      <div className="h-px flex-1 bg-hairline" /> or with email <div className="h-px flex-1 bg-hairline" />
                    </div>
                  </>
                )}

                {/* Notices */}
                {notice && (
                  <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" /><span>{notice}</span>
                  </div>
                )}
                {error && (
                  <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" /><span>{error}</span>
                  </div>
                )}

                {/* SIGN IN */}
                {isSignIn && (
                  <form onSubmit={handleSignIn} className="space-y-3.5" noValidate>
                    <Field icon={Mail} label="Email address" error={fieldErrors.email}>
                      <input type="email" placeholder="you@company.com" value={email} autoComplete="email"
                        disabled={anyBusy}
                        onChange={(e) => setEmail(e.target.value)} className="input-base" />
                    </Field>
                    <Field icon={Lock} label="Password" error={fieldErrors.password}
                      trailing={
                        <button type="button" onClick={() => setShowPw((v) => !v)}
                          className="text-ink-mute hover:text-ink" aria-label={showPw ? "Hide password" : "Show password"}>
                          {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>}>
                      <input type={showPw ? "text" : "password"} placeholder="Your password" value={password}
                        disabled={anyBusy}
                        autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} className="input-base" />
                    </Field>

                    {/* Remember + duration + forgot */}
                    <div className="rounded-xl border border-hairline bg-surface/60 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-ink">
                          <input type="checkbox" checked={remember} onChange={(e) => { setRemember(e.target.checked); setDurationOpen(false); }}
                            className="size-3.5 rounded border-hairline accent-brand" />
                          Remember me
                        </label>
                        <button type="button" onClick={() => switchMode("forgot")}
                          className="font-semibold text-brand hover:underline">
                          Forgot password?
                        </button>
                      </div>

                      {remember && (
                        <div className="mt-3">
                          <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-ink-mute">
                            <Clock className="size-3" /> keep me signed in for
                          </div>
                          <div className="relative">
                            <button type="button" onClick={() => setDurationOpen((v) => !v)}
                              className="flex w-full items-center justify-between rounded-lg border border-hairline bg-white px-3 py-2 text-left text-[13px] transition hover:border-brand/40">
                              <span>
                                <span className="font-semibold text-ink">{currentDuration.label}</span>
                                <span className="ml-2 text-[11px] text-ink-mute">{currentDuration.hint}</span>
                              </span>
                              <ChevronDown className={`size-4 text-ink-mute transition-transform ${durationOpen ? "rotate-180" : ""}`} />
                            </button>
                            {durationOpen && (
                              <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-hairline bg-white shadow-lg">
                                {SESSION_DURATIONS.map((d) => (
                                  <button key={d.id} type="button"
                                    onClick={() => { setDuration(d.id); setDurationOpen(false); }}
                                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] transition hover:bg-surface ${
                                      d.id === duration ? "bg-brand/5" : ""
                                    }`}>
                                    <span>
                                      <span className="font-semibold text-ink">{d.label}</span>
                                      <span className="ml-2 text-[11px] text-ink-mute">{d.hint}</span>
                                    </span>
                                    {d.id === duration && <CheckCircle2 className="size-4 text-brand" />}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <SubmitButton loading={signingIn} disabled={anyBusy && !signingIn} label="Sign in to portal" />
                  </form>
                )}

                {/* SIGN UP */}
                {isSignUp && (
                  <form onSubmit={handleSignUp} className="space-y-3.5" noValidate>
                    <Field icon={User} label="Full name" error={fieldErrors.name}>
                      <input type="text" placeholder="Rahul Sharma" value={fullName} disabled={anyBusy}
                        onChange={(e) => setFullName(e.target.value)} className="input-base" />
                    </Field>
                    <Field icon={Mail} label="Email address" error={fieldErrors.email}>
                      <input type="email" placeholder="you@company.com" value={email} autoComplete="email" disabled={anyBusy}
                        onChange={(e) => setEmail(e.target.value)} className="input-base" />
                    </Field>
                    <Field icon={Lock} label="Password" error={fieldErrors.password}
                      trailing={
                        <button type="button" onClick={() => setShowPw((v) => !v)}
                          className="text-ink-mute hover:text-ink">
                          {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>}>
                      <input type={showPw ? "text" : "password"} placeholder="At least 8 characters"
                        value={password} autoComplete="new-password" disabled={anyBusy}
                        onChange={(e) => setPassword(e.target.value)} className="input-base" />
                    </Field>

                    {password.length > 0 && (
                      <div>
                        <div className="flex gap-1">
                          {[0, 1, 2, 3].map((i) => (
                            <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < pwMeter.score ? pwMeter.tone : "bg-hairline"}`} />
                          ))}
                        </div>
                        <div className="mt-1 font-mono text-[10.5px] uppercase tracking-widest text-ink-mute">
                          strength: <span className={`font-bold ${pwMeter.text}`}>{pwMeter.label}</span>
                          <span className="mx-1.5 text-ink-mute/40">·</span>8+ chars, letter & number
                        </div>
                      </div>
                    )}

                    <label className="inline-flex cursor-pointer items-start gap-2 text-xs text-ink-mute">
                      <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}
                        disabled={anyBusy}
                        className="mt-0.5 size-3.5 rounded border-hairline accent-brand" />
                      <span>I agree to the <a className="font-semibold text-brand hover:underline" href="#">Terms</a>{" "}
                        & <a className="font-semibold text-brand hover:underline" href="#">Privacy Policy</a>.</span>
                    </label>

                    <SubmitButton loading={signingUp} disabled={anyBusy && !signingUp} label="Create my account" />
                  </form>
                )}

                {/* VERIFY */}
                {isVerify && (
                  <form onSubmit={handleVerify} className="mt-4 space-y-4" noValidate>
                    <Field icon={KeyRound} label="6-digit verification code" error={fieldErrors.otp}>
                      <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={6}
                        placeholder="000000" value={otp} disabled={anyBusy}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        className="input-base tracking-[0.5em] text-center font-mono text-lg" autoFocus />
                    </Field>
                    <SubmitButton loading={verifying} disabled={anyBusy && !verifying} label="Verify & continue" />
                    <div className="flex items-center justify-between text-xs">
                      <button type="button" disabled={anyBusy} onClick={() => switchMode("signup")}
                        className="inline-flex items-center gap-1 font-semibold text-ink-mute hover:text-ink disabled:opacity-50">
                        <ArrowLeft className="size-3" /> Change email
                      </button>
                      <button type="button" onClick={handleResendCode} disabled={resendCooldown > 0 || anyBusy}
                        className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline disabled:text-ink-mute/50 disabled:no-underline">
                        {resending && <Loader2 className="size-3 animate-spin" />}
                        {resending ? "Sending…" : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
                      </button>
                    </div>
                  </form>
                )}

                {/* FORGOT */}
                {isForgot && (
                  <form onSubmit={handleForgot} className="mt-4 space-y-4" noValidate>
                    <Field icon={Mail} label="Email address" error={fieldErrors.email}>
                      <input type="email" placeholder="you@company.com" value={email} autoComplete="email"
                        disabled={anyBusy}
                        onChange={(e) => setEmail(e.target.value)} className="input-base" autoFocus />
                    </Field>
                    <SubmitButton loading={forgotting} disabled={anyBusy && !forgotting} label="Send reset link" />
                    <button type="button" disabled={anyBusy} onClick={() => switchMode("signin")}
                      className="inline-flex w-full items-center justify-center gap-1 text-xs font-semibold text-ink-mute hover:text-ink disabled:opacity-50">
                      <ArrowLeft className="size-3" /> Back to sign in
                    </button>
                  </form>
                )}

                {/* Footer switch */}
                {(isSignIn || isSignUp) && (
                  <p className="mt-5 text-center text-sm text-ink-mute">
                    {isSignIn ? "New to HyperHost? " : "Already have an account? "}
                    <button disabled={anyBusy} onClick={() => switchMode(isSignIn ? "signup" : "signin")}
                      className="font-bold text-brand hover:underline disabled:opacity-50">
                      {isSignIn ? "Create a free account" : "Sign in instead"}
                    </button>
                  </p>
                )}
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-ink-mute">
              Need help?{" "}
              <a href="https://wa.me/919065210128" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-brand hover:underline">
                WhatsApp support <ArrowUpRight className="size-3" />
              </a>
              <span className="mx-2">·</span>
              <Link to="/" className="hover:text-ink">Homepage</Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

function SubmitButton({ loading, disabled, label }: { loading: boolean; disabled?: boolean; label: string }) {
  return (
    <button type="submit" disabled={loading || disabled}
      aria-busy={loading}
      className="group relative mt-1 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-brand-dark px-4 py-3 text-[13.5px] font-bold text-white shadow-[0_10px_25px_-10px_rgba(15,23,42,0.6)] transition-all hover:bg-brand disabled:cursor-not-allowed disabled:opacity-60">
      {loading ? (<><Loader2 className="size-4 animate-spin" /> Please wait…</>) : (
        <>{label}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></>
      )}
    </button>
  );
}

function Field({
  icon: Icon, label, children, trailing, error,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
  trailing?: React.ReactNode;
  error?: string;
}) {
  return (
    <label className="group block">
      <span className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-mute">{label}</span>
      <span className={`flex items-center gap-2.5 rounded-xl border bg-white px-3.5 py-2.5 transition-colors focus-within:ring-2 ${
        error
          ? "border-rose-300 focus-within:border-rose-400 focus-within:ring-rose-200"
          : "border-hairline focus-within:border-brand focus-within:ring-brand/20"
      }`}>
        <Icon className={`size-4 shrink-0 ${error ? "text-rose-400" : "text-ink-mute group-focus-within:text-brand"}`} />
        {children}
        {trailing}
      </span>
      {error && (
        <span className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600">
          <AlertCircle className="size-3" /> {error}
        </span>
      )}
    </label>
  );
}

function Corner({ className = "", pos }: { className?: string; pos: "tl" | "tr" | "bl" | "br" }) {
  const borders = {
    tl: "border-l-2 border-t-2 rounded-tl-md",
    tr: "border-r-2 border-t-2 rounded-tr-md",
    bl: "border-l-2 border-b-2 rounded-bl-md",
    br: "border-r-2 border-b-2 rounded-br-md",
  }[pos];
  return <span aria-hidden className={`absolute size-4 border-brand/50 ${borders} ${className}`} />;
}
