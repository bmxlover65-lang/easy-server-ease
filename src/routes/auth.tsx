import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { bootstrapAdmin } from "@/lib/orders.functions";
import {
  ShieldCheck, Eye, EyeOff, Mail, Lock, User, ArrowRight,
  Server, CheckCircle2, Loader2, KeyRound, ArrowLeft, AlertCircle,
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
    { label: "Too short", tone: "bg-rose-500", text: "text-rose-600" },
    { label: "Weak", tone: "bg-orange-500", text: "text-orange-600" },
    { label: "Okay", tone: "bg-amber-500", text: "text-amber-600" },
    { label: "Strong", tone: "bg-emerald-500", text: "text-emerald-600" },
    { label: "Excellent", tone: "bg-emerald-600", text: "text-emerald-700" },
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
  const [agree, setAgree] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => { boot({}).catch(() => { /* ignore */ }); }, [boot]);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const dest = await routeAfterLogin(data.user.id);
      navigate({ to: (next as any) || (dest === "admin" ? "/admin" : "/dashboard") });
    });
  }, [navigate, next]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const pwMeter = useMemo(() => passwordScore(password), [password]);

  function clearMessages() {
    setError(null); setNotice(null); setFieldErrors({});
  }

  function switchMode(m: Mode) {
    clearMessages();
    setMode(m);
  }

  async function afterAuth() {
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
    e.preventDefault(); clearMessages();
    if (!validate({ email: true })) return;
    if (!password) { setFieldErrors({ password: "Please enter your password" }); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await afterAuth();
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Sign-in failed"));
    } finally { setLoading(false); }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault(); clearMessages();
    if (!validate({ email: true, password: true, name: true })) return;
    if (!agree) { setError("Please accept the Terms & Privacy Policy to continue."); return; }
    setLoading(true);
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
    } finally { setLoading(false); }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault(); clearMessages();
    const code = otp.trim();
    if (!/^\d{6}$/.test(code)) { setFieldErrors({ otp: "Enter the 6-digit code from your email" }); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
      if (error) throw error;
      await afterAuth();
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Verification failed"));
    } finally { setLoading(false); }
  }

  async function handleResendCode() {
    if (resendCooldown > 0) return;
    clearMessages();
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      setNotice(`A new verification code has been sent to ${email}.`);
      setResendCooldown(45);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Could not resend code"));
    } finally { setLoading(false); }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault(); clearMessages();
    if (!validate({ email: true })) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setNotice(`If an account exists for ${email}, we've sent a password reset link. Please check your inbox.`);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Could not send reset email"));
    } finally { setLoading(false); }
  }

  async function handleGoogle() {
    clearMessages();
    setGoogleLoading(true);
    try {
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
    <div className="min-h-screen bg-white text-ink">
      {/* Top bar */}
      <header className="border-b border-hairline bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-lg bg-brand/10 ring-1 ring-brand/20">
              <Server className="size-4 text-brand" />
            </span>
            <span className="text-base font-extrabold tracking-tight">HyperHost</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-mute hover:text-ink">
            <ArrowLeft className="size-4" /> Back to site
          </Link>
        </div>
      </header>

      <main className="container-page grid grid-cols-1 gap-10 py-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:py-16">
        {/* LEFT — marketing panel (light) */}
        <aside className="hidden lg:flex flex-col justify-center">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-hairline bg-brand/5 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand">
            <ShieldCheck className="size-3" /> Client & Admin Portal
          </div>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight text-ink xl:text-[44px]">
            Manage your hosting,<br />
            <span className="text-brand">the professional way.</span>
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-mute">
            One secure portal for VPS, Cloud NVMe, cPanel hosting and domains. Instant credentials,
            live status, and human support on WhatsApp — 24×7.
          </p>

          <ul className="mt-8 space-y-3">
            {[
              "Instant deployment after payment approval",
              "cPanel / root SSH credentials in one click",
              "Free SSL, DDoS protection & daily backups",
              "Mumbai datacenter — low-latency for India",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5 text-sm text-ink/85">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                {t}
              </li>
            ))}
          </ul>

          <div className="mt-10 flex items-center gap-3 rounded-2xl border border-hairline bg-surface p-4">
            <div className="flex -space-x-2">
              {["#0ea5e9", "#6366f1", "#10b981"].map((c) => (
                <span key={c} className="size-7 rounded-full border-2 border-white" style={{ background: c }} />
              ))}
            </div>
            <div className="text-xs text-ink-mute">
              <div className="font-bold text-ink">Trusted by 2,400+ businesses</div>
              across India — 4.9/5 average rating.
            </div>
          </div>
        </aside>

        {/* RIGHT — form card */}
        <section className="flex items-start justify-center lg:justify-end">
          <div className="w-full max-w-md">
            <div className="rounded-2xl border border-hairline bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_20px_40px_-20px_rgba(15,23,42,0.15)] sm:p-8">
              {/* Header */}
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-ink">
                  {isSignIn && "Welcome back"}
                  {isSignUp && "Create your account"}
                  {isVerify && "Verify your email"}
                  {isForgot && "Reset your password"}
                </h2>
                <p className="mt-1.5 text-sm text-ink-mute">
                  {isSignIn && "Sign in to manage your hosting & VPS services."}
                  {isSignUp && "Get instant access to your dashboard, credentials & DNS tools."}
                  {isVerify && `Enter the 6-digit code sent to ${email || "your inbox"}.`}
                  {isForgot && "We'll email you a secure link to set a new password."}
                </p>
              </div>

              {/* Tabs (only for signin/signup) */}
              {(isSignIn || isSignUp) && (
                <div className="relative mt-6 grid grid-cols-2 rounded-xl bg-surface p-1 text-sm font-semibold ring-1 ring-hairline">
                  <span
                    aria-hidden
                    className="absolute inset-y-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-sm ring-1 ring-hairline transition-transform duration-300"
                    style={{ transform: isSignIn ? "translateX(4px)" : "translateX(calc(100% + 4px))" }}
                  />
                  <button type="button" onClick={() => switchMode("signin")}
                    className={`relative z-10 rounded-lg py-2 transition-colors ${isSignIn ? "text-ink" : "text-ink-mute hover:text-ink"}`}>
                    Sign in
                  </button>
                  <button type="button" onClick={() => switchMode("signup")}
                    className={`relative z-10 rounded-lg py-2 transition-colors ${isSignUp ? "text-ink" : "text-ink-mute hover:text-ink"}`}>
                    Create account
                  </button>
                </div>
              )}

              {/* Google (signin & signup only) */}
              {(isSignIn || isSignUp) && (
                <>
                  <button onClick={handleGoogle} disabled={googleLoading}
                    className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-all hover:bg-surface hover:shadow-sm disabled:opacity-60">
                    {googleLoading ? <Loader2 className="size-4 animate-spin" /> : (
                      <svg className="size-4" viewBox="0 0 24 24"><path fill="#4285f4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2-1.9 3.3-4.7 3.3-8z"/><path fill="#34a853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .6-2.2 1-3.8 1-3 0-5.5-2-6.4-4.7H1.9v2.9C3.7 20.4 7.5 23 12 23z"/><path fill="#fbbc04" d="M5.6 13.9c-.2-.6-.4-1.3-.4-2s.1-1.4.4-2V7H1.9C1.2 8.5.8 10.2.8 12s.4 3.5 1.1 5l3.7-3z"/><path fill="#ea4335" d="M12 4.9c1.7 0 3.2.6 4.4 1.7l3.1-3.1C17.5 1.7 15 .8 12 .8 7.5.8 3.7 3.4 1.9 7l3.7 2.9C6.5 7.1 9 4.9 12 4.9z"/></svg>
                    )}
                    Continue with Google
                  </button>
                  <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-ink-mute/70">
                    <div className="h-px flex-1 bg-hairline" /> or with email <div className="h-px flex-1 bg-hairline" />
                  </div>
                </>
              )}

              {/* Notices / errors */}
              {notice && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}
              {error && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* SIGN IN */}
              {isSignIn && (
                <form onSubmit={handleSignIn} className="space-y-3.5" noValidate>
                  <Field icon={Mail} label="Email address" error={fieldErrors.email}>
                    <input type="email" placeholder="you@company.com" value={email} autoComplete="email"
                      onChange={(e) => setEmail(e.target.value)} className="input-base" />
                  </Field>
                  <Field icon={Lock} label="Password" error={fieldErrors.password}
                    trailing={
                      <button type="button" onClick={() => setShowPw((v) => !v)}
                        className="text-ink-mute hover:text-ink" aria-label={showPw ? "Hide password" : "Show password"}>
                        {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>}>
                    <input type={showPw ? "text" : "password"} placeholder="Your password" value={password}
                      autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} className="input-base" />
                  </Field>

                  <div className="flex items-center justify-between text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-ink-mute">
                      <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                        className="size-3.5 rounded border-hairline accent-brand" />
                      Remember me
                    </label>
                    <button type="button" onClick={() => switchMode("forgot")}
                      className="font-semibold text-brand hover:underline">
                      Forgot password?
                    </button>
                  </div>

                  <SubmitButton loading={loading} label="Sign in to portal" />
                </form>
              )}

              {/* SIGN UP */}
              {isSignUp && (
                <form onSubmit={handleSignUp} className="space-y-3.5" noValidate>
                  <Field icon={User} label="Full name" error={fieldErrors.name}>
                    <input type="text" placeholder="Rahul Sharma" value={fullName}
                      onChange={(e) => setFullName(e.target.value)} className="input-base" />
                  </Field>
                  <Field icon={Mail} label="Email address" error={fieldErrors.email}>
                    <input type="email" placeholder="you@company.com" value={email} autoComplete="email"
                      onChange={(e) => setEmail(e.target.value)} className="input-base" />
                  </Field>
                  <Field icon={Lock} label="Password" error={fieldErrors.password}
                    trailing={
                      <button type="button" onClick={() => setShowPw((v) => !v)}
                        className="text-ink-mute hover:text-ink">
                        {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>}>
                    <input type={showPw ? "text" : "password"} placeholder="At least 8 characters"
                      value={password} autoComplete="new-password"
                      onChange={(e) => setPassword(e.target.value)} className="input-base" />
                  </Field>

                  {password.length > 0 && (
                    <div>
                      <div className="flex gap-1">
                        {[0, 1, 2, 3].map((i) => (
                          <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < pwMeter.score ? pwMeter.tone : "bg-hairline"}`} />
                        ))}
                      </div>
                      <div className="mt-1 text-[11px] text-ink-mute">
                        Strength: <span className={`font-semibold ${pwMeter.text}`}>{pwMeter.label}</span>
                        {" · "}Use 8+ chars with a letter & number.
                      </div>
                    </div>
                  )}

                  <label className="inline-flex cursor-pointer items-start gap-2 text-xs text-ink-mute">
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}
                      className="mt-0.5 size-3.5 rounded border-hairline accent-brand" />
                    <span>I agree to the <a className="font-semibold text-brand hover:underline" href="#">Terms</a>{" "}
                      & <a className="font-semibold text-brand hover:underline" href="#">Privacy Policy</a>.</span>
                  </label>

                  <SubmitButton loading={loading} label="Create my account" />
                </form>
              )}

              {/* VERIFY */}
              {isVerify && (
                <form onSubmit={handleVerify} className="space-y-4" noValidate>
                  <Field icon={KeyRound} label="6-digit verification code" error={fieldErrors.otp}>
                    <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={6}
                      placeholder="000000" value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      className="input-base tracking-[0.5em] text-center font-mono text-lg" autoFocus />
                  </Field>
                  <SubmitButton loading={loading} label="Verify & continue" />
                  <div className="flex items-center justify-between text-xs">
                    <button type="button" onClick={() => switchMode("signup")}
                      className="inline-flex items-center gap-1 font-semibold text-ink-mute hover:text-ink">
                      <ArrowLeft className="size-3" /> Change email
                    </button>
                    <button type="button" onClick={handleResendCode} disabled={resendCooldown > 0 || loading}
                      className="font-semibold text-brand hover:underline disabled:text-ink-mute/50 disabled:no-underline">
                      {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
                    </button>
                  </div>
                </form>
              )}

              {/* FORGOT */}
              {isForgot && (
                <form onSubmit={handleForgot} className="space-y-4" noValidate>
                  <Field icon={Mail} label="Email address" error={fieldErrors.email}>
                    <input type="email" placeholder="you@company.com" value={email} autoComplete="email"
                      onChange={(e) => setEmail(e.target.value)} className="input-base" autoFocus />
                  </Field>
                  <SubmitButton loading={loading} label="Send reset link" />
                  <button type="button" onClick={() => switchMode("signin")}
                    className="inline-flex w-full items-center justify-center gap-1 text-xs font-semibold text-ink-mute hover:text-ink">
                    <ArrowLeft className="size-3" /> Back to sign in
                  </button>
                </form>
              )}

              {/* Footer switch */}
              {(isSignIn || isSignUp) && (
                <p className="mt-5 text-center text-sm text-ink-mute">
                  {isSignIn ? "New to HyperHost? " : "Already have an account? "}
                  <button onClick={() => switchMode(isSignIn ? "signup" : "signin")}
                    className="font-bold text-brand hover:underline">
                    {isSignIn ? "Create a free account" : "Sign in instead"}
                  </button>
                </p>
              )}
            </div>

            <p className="mt-6 text-center text-xs text-ink-mute">
              Need help?{" "}
              <a href="https://wa.me/919065210128" target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">
                WhatsApp support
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

function SubmitButton({ loading, label }: { loading: boolean; label: string }) {
  return (
    <button type="submit" disabled={loading}
      className="group mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-dark hover:shadow-md disabled:opacity-60">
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
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-ink-mute">{label}</span>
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
