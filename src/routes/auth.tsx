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
  Eye, EyeOff, Mail, Lock, User, ArrowRight,
  CheckCircle2, Loader2, ArrowLeft, AlertCircle,
  Server, ShieldCheck, Zap, HeadphonesIcon, Phone, MapPin, Globe2,
} from "lucide-react";

const SearchSchema = z.object({ next: z.string().optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => SearchSchema.parse(s),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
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

type Mode = "signin" | "signup" | "forgot";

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

function friendlyAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Incorrect email or password. Please try again.";
  if (m.includes("email not confirmed")) return "Your account is not active yet. Please try signing up again or contact support.";
  if (m.includes("user already registered")) return "An account with this email already exists. Try signing in.";
  if (m.includes("rate limit") || m.includes("over_email_send_rate_limit")) return "Too many attempts. Please wait a minute and try again.";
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
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [address1, setAddress1] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [postcode, setPostcode] = useState("");
  const [country, setCountry] = useState("India");

  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [duration, setDuration] = useState<SessionDurationId>("7d");
  const [agree, setAgree] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [signingIn, setSigningIn] = useState(false);
  const [signingUp, setSigningUp] = useState(false);
  const [forgotting, setForgotting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const anyBusy = signingIn || signingUp || forgotting || googleLoading;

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

  const strongPw = useMemo(() => passwordSchema.safeParse(password).success, [password]);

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
    const missing: Record<string, string> = {};
    if (phone.trim().length < 6) missing.phone = "Enter a valid phone number";
    if (whatsapp.trim().length < 6) missing.whatsapp = "Enter your WhatsApp number";
    if (address1.trim().length < 3) missing.address1 = "Enter your street address";
    if (city.trim().length < 1) missing.city = "Enter your city";
    if (stateName.trim().length < 1) missing.state = "Enter your state";
    if (postcode.trim().length < 3) missing.postcode = "Enter a valid postcode";
    if (Object.keys(missing).length) { setFieldErrors((p) => ({ ...p, ...missing })); return; }
    if (!agree) { setError("Please accept the Terms & Privacy Policy to continue."); return; }
    setSigningUp(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth`,
          data: { full_name: fullName },
        },
      });
      if (error) throw error;
      if (!data.session) {
        const login = await supabase.auth.signInWithPassword({ email, password });
        if (login.error) throw login.error;
      }
      const { data: authed } = await supabase.auth.getUser();
      if (authed.user?.id) {
        const [firstName, ...rest] = fullName.trim().split(/\s+/);
        await supabase.from("profiles").upsert({
          id: authed.user.id,
          email,
          full_name: fullName.trim(),
          first_name: firstName ?? "",
          last_name: rest.join(" "),
          phone: phone.trim(),
          whatsapp: whatsapp.trim(),
          address1: address1.trim(),
          city: city.trim(),
          state: stateName.trim(),
          postcode: postcode.trim(),
          country,
        }, { onConflict: "id" });
      }
      await afterAuth();
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? err.message : "Sign-up failed"));
    } finally { setSigningUp(false); }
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
  const isForgot = mode === "forgot";

  return (
    <div className="min-h-screen bg-white text-ink">
      {/* Header */}
      <header className="border-b border-hairline bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-lg bg-brand/10 ring-1 ring-brand/20">
              <Server className="size-4 text-brand" />
            </span>
            <span className="text-base font-extrabold tracking-tight">HyperHost</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-mute hover:text-ink max-md:min-h-11">
            <ArrowLeft className="size-4" /> Back to home
          </Link>
        </div>
      </header>

      <main className="container-page grid grid-cols-1 gap-12 py-10 lg:grid-cols-[1fr_minmax(0,440px)] lg:gap-16 lg:py-16">
        {/* LEFT — simple marketing panel */}
        <aside className="hidden lg:block">
          <span className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-mute">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" /> Client Portal
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-brand-dark sm:text-5xl">
            Manage your hosting <br />
            <span className="text-brand">in one place.</span>
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-soft">
            Sign in to access your VPS, cPanel hosting, domains, DNS, invoices and
            24×7 WhatsApp support — all from a single dashboard.
          </p>

          <div className="mt-10 space-y-4">
            {[
              { i: ShieldCheck, t: "Secure & isolated", d: "Enterprise-grade infra with per-user RLS on every service." },
              { i: Zap, t: "Instant provisioning", d: "Credentials, IPs and nameservers ready right after approval." },
              { i: HeadphonesIcon, t: "24×7 human support", d: "WhatsApp us anytime at +91 90652 10128." },
            ].map(({ i: Icon, t, d }) => (
              <div key={t} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand ring-1 ring-brand/15">
                  <Icon className="size-4" />
                </span>
                <div>
                  <div className="text-sm font-bold text-ink">{t}</div>
                  <div className="text-[13px] text-ink-mute">{d}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 grid grid-cols-3 gap-4 border-t border-hairline pt-6">
            {[
              { k: "Uptime", v: "99.99%" },
              { k: "Region", v: "IN · Mumbai" },
              { k: "Support", v: "24 × 7" },
            ].map((m) => (
              <div key={m.k}>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-mute">{m.k}</div>
                <div className="mt-1 text-lg font-extrabold text-brand-dark">{m.v}</div>
              </div>
            ))}
          </div>
        </aside>

        {/* RIGHT — form card */}
        <section className="flex justify-center lg:justify-end">
          <div className="w-full max-w-[440px]">
            <div className="rounded-2xl border border-hairline bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_20px_40px_-20px_rgba(15,23,42,0.15)] sm:p-8">
              <h2 className="text-2xl font-extrabold tracking-tight text-ink">
                {isSignIn && "Welcome back"}
                {isSignUp && "Create your account"}
                {isForgot && "Reset your password"}
              </h2>
              <p className="mt-1.5 text-sm text-ink-mute">
                {isSignIn && "Sign in to your HyperHost client portal."}
                {isSignUp && "Create your account and enter the dashboard instantly."}
                {isForgot && "We'll email you a secure link to set a new password."}
              </p>

              {/* Tabs */}
              {(isSignIn || isSignUp) && (
                <div className="relative mt-6 grid grid-cols-2 rounded-lg bg-surface p-1 text-sm font-semibold ring-1 ring-hairline">
                  <span
                    aria-hidden
                    className="absolute inset-y-1 w-[calc(50%-4px)] rounded-md bg-white shadow-sm ring-1 ring-hairline transition-transform duration-300"
                    style={{ transform: isSignIn ? "translateX(4px)" : "translateX(calc(100% + 4px))" }}
                  />
                  <button type="button" disabled={anyBusy} onClick={() => switchMode("signin")}
                    className={`relative z-10 rounded-md py-2 transition-colors ${isSignIn ? "text-ink" : "text-ink-mute hover:text-ink"}`}>
                    Sign in
                  </button>
                  <button type="button" disabled={anyBusy} onClick={() => switchMode("signup")}
                    className={`relative z-10 rounded-md py-2 transition-colors ${isSignUp ? "text-ink" : "text-ink-mute hover:text-ink"}`}>
                    Create account
                  </button>
                </div>
              )}

              {(isSignIn || isSignUp) && (
                <>
                  <button onClick={handleGoogle} disabled={anyBusy}
                    className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-all hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60">
                    {googleLoading ? <Loader2 className="size-4 animate-spin" /> : (
                      <svg className="size-4" viewBox="0 0 24 24"><path fill="#4285f4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2-1.9 3.3-4.7 3.3-8z"/><path fill="#34a853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .6-2.2 1-3.8 1-3 0-5.5-2-6.4-4.7H1.9v2.9C3.7 20.4 7.5 23 12 23z"/><path fill="#fbbc04" d="M5.6 13.9c-.2-.6-.4-1.3-.4-2s.1-1.4.4-2V7H1.9C1.2 8.5.8 10.2.8 12s.4 3.5 1.1 5l3.7-3z"/><path fill="#ea4335" d="M12 4.9c1.7 0 3.2.6 4.4 1.7l3.1-3.1C17.5 1.7 15 .8 12 .8 7.5.8 3.7 3.4 1.9 7l3.7 2.9C6.5 7.1 9 4.9 12 4.9z"/></svg>
                    )}
                    {googleLoading ? "Redirecting…" : "Continue with Google"}
                  </button>
                  <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-ink-mute">
                    <div className="h-px flex-1 bg-hairline" /> or <div className="h-px flex-1 bg-hairline" />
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
                        className="text-ink-mute hover:text-ink max-md:-m-3 max-md:p-3" aria-label={showPw ? "Hide password" : "Show password"}>
                        {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>}>
                    <input type={showPw ? "text" : "password"} placeholder="Your password" value={password}
                      disabled={anyBusy}
                      autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} className="input-base" />
                  </Field>

                  <div className="flex items-center justify-between text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-ink">
                      <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                        className="size-3.5 rounded border-hairline accent-brand" />
                      Remember me
                    </label>
                    <button type="button" onClick={() => switchMode("forgot")}
                      className="font-semibold text-brand hover:underline max-md:-my-3 max-md:py-3">
                      Forgot password?
                    </button>
                  </div>

                  {remember && (
                    <select
                      value={duration}
                      onChange={(e) => setDuration(e.target.value as SessionDurationId)}
                      className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-xs font-medium text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    >
                      {SESSION_DURATIONS.map((d) => (
                        <option key={d.id} value={d.id}>Stay signed in for {d.label.toLowerCase()}</option>
                      ))}
                    </select>
                  )}

                  <SubmitButton loading={signingIn} disabled={anyBusy && !signingIn} label="Sign in" />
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
                    <div className={`text-[11px] font-medium ${strongPw ? "text-emerald-600" : "text-ink-mute"}`}>
                      {strongPw ? "✓ Strong password" : "Use 8+ characters with a letter and a number."}
                    </div>
                  )}

                  <div className="!mt-5 rounded-xl border border-hairline bg-surface/60 p-3">
                    <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-ink-mute">
                      <MapPin className="size-3.5 text-brand" /> Contact & billing address
                      <span className="ml-auto text-[10px] font-medium normal-case tracking-normal text-ink-mute">Used automatically at checkout</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field icon={Phone} label="Phone" error={fieldErrors.phone}>
                        <input type="tel" placeholder="+91 98765 43210" value={phone} disabled={anyBusy}
                          onChange={(e) => setPhone(e.target.value)} className="input-base" />
                      </Field>
                      <Field icon={Phone} label="WhatsApp" error={fieldErrors.whatsapp}>
                        <input type="tel" placeholder="+91 98765 43210" value={whatsapp} disabled={anyBusy}
                          onChange={(e) => setWhatsapp(e.target.value)} className="input-base" />
                      </Field>
                      <div className="col-span-2">
                        <Field icon={MapPin} label="Street address" error={fieldErrors.address1}>
                          <input type="text" placeholder="House / street / area" value={address1} disabled={anyBusy}
                            onChange={(e) => setAddress1(e.target.value)} className="input-base" />
                        </Field>
                      </div>
                      <Field icon={MapPin} label="City" error={fieldErrors.city}>
                        <input type="text" placeholder="Mumbai" value={city} disabled={anyBusy}
                          onChange={(e) => setCity(e.target.value)} className="input-base" />
                      </Field>
                      <Field icon={MapPin} label="State" error={fieldErrors.state}>
                        <input type="text" placeholder="Maharashtra" value={stateName} disabled={anyBusy}
                          onChange={(e) => setStateName(e.target.value)} className="input-base" />
                      </Field>
                      <Field icon={MapPin} label="Postcode" error={fieldErrors.postcode}>
                        <input type="text" placeholder="400001" value={postcode} disabled={anyBusy}
                          onChange={(e) => setPostcode(e.target.value)} className="input-base" />
                      </Field>
                      <Field icon={Globe2} label="Country">
                        <select value={country} disabled={anyBusy}
                          onChange={(e) => setCountry(e.target.value)} className="input-base bg-transparent">
                          {["India","United States","United Kingdom","United Arab Emirates","Singapore","Germany","Canada","Australia"].map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </Field>
                    </div>
                  </div>


                  <label className="inline-flex cursor-pointer items-start gap-2 text-xs text-ink-mute">
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}
                      disabled={anyBusy}
                      className="mt-0.5 size-3.5 rounded border-hairline accent-brand" />
                    <span>I agree to the <a className="font-semibold text-brand hover:underline max-md:-my-3 max-md:py-3" href="#">Terms</a>{" "}
                      & <a className="font-semibold text-brand hover:underline max-md:-my-3 max-md:py-3" href="#">Privacy Policy</a>.</span>
                  </label>

                  <SubmitButton loading={signingUp} disabled={anyBusy && !signingUp} label="Create account" />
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
                    className="inline-flex w-full items-center justify-center gap-1 text-xs font-semibold text-ink-mute hover:text-ink disabled:opacity-50 max-md:min-h-11">
                    <ArrowLeft className="size-3" /> Back to sign in
                  </button>
                </form>
              )}

              {/* Footer switch */}
              {(isSignIn || isSignUp) && (
                <p className="mt-5 text-center text-sm text-ink-mute">
                  {isSignIn ? "New to HyperHost? " : "Already have an account? "}
                  <button disabled={anyBusy} onClick={() => switchMode(isSignIn ? "signup" : "signin")}
                    className="font-bold text-brand hover:underline disabled:opacity-50 max-md:-my-3 max-md:py-3">
                    {isSignIn ? "Create a free account" : "Sign in instead"}
                  </button>
                </p>
              )}
            </div>

            <p className="mt-6 text-center text-xs text-ink-mute">
              Need help?{" "}
              <a href="https://wa.me/919065210128" target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline max-md:-my-3 max-md:py-3">
                WhatsApp support
              </a>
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
      className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60">
      {loading ? (<><Loader2 className="size-4 animate-spin" /> Please wait…</>) : (
        <>{label} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></>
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
