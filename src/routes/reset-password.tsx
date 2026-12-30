import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import {
  Server, Lock, Eye, EyeOff, ArrowRight, ArrowLeft,
  Loader2, CheckCircle2, AlertCircle,
} from "lucide-react";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Reset password — HyperHost" },
      { name: "description", content: "Set a new password for your HyperHost client portal account." },
      { property: "og:title", content: "Reset password — HyperHost" },
      { property: "og:description", content: "Set a new password for your HyperHost account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [validSession, setValidSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});

  useEffect(() => {
    // Supabase attaches recovery session via URL hash automatically.
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (session && event === "SIGNED_IN")) {
        setValidSession(true);
      }
      setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setValidSession(true);
      setReady(true);
    });
    return () => { sub.subscription.unsubscribe(); };
  }, []);

  const strong = useMemo(() => passwordSchema.safeParse(password).success, [password]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setNotice(null);
    const errs: Record<string, string> = {};
    const r = passwordSchema.safeParse(password);
    if (!r.success) errs.password = r.error.issues[0].message;
    if (password !== confirm) errs.confirm = "Passwords do not match";
    setFieldErr(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setNotice("Password updated successfully. Redirecting you to your dashboard…");
      setTimeout(() => navigate({ to: "/dashboard" }), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password");
    } finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-hairline bg-white">
        <div className="container-page flex h-16 items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-lg bg-brand/10 ring-1 ring-brand/20">
              <Server className="size-4 text-brand" />
            </span>
            <span className="text-base font-extrabold tracking-tight">HyperHost</span>
          </Link>
          <Link to="/auth" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-mute hover:text-ink max-md:min-h-11">
            <ArrowLeft className="size-4" /> Back to sign in
          </Link>
        </div>
      </header>

      <main className="container-page flex items-start justify-center py-16">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-hairline bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_20px_40px_-20px_rgba(15,23,42,0.15)] sm:p-8">
            <h1 className="text-2xl font-extrabold tracking-tight">Set a new password</h1>
            <p className="mt-1.5 text-sm text-ink-mute">
              Choose a strong password you haven't used before.
            </p>

            {ready && !validSession && (
              <div className="mt-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div>
                  This reset link is invalid or has expired. Please{" "}
                  <Link to="/auth" className="font-semibold underline">request a new one</Link>.
                </div>
              </div>
            )}

            {notice && (
              <div className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" /><span>{notice}</span>
              </div>
            )}
            {error && (
              <div className="mt-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                <AlertCircle className="mt-0.5 size-4 shrink-0" /><span>{error}</span>
              </div>
            )}

            {validSession && (
              <form onSubmit={handleSubmit} className="mt-6 space-y-3.5" noValidate>
                <PwField label="New password" value={password} onChange={setPassword}
                  show={showPw} setShow={setShowPw} error={fieldErr.password} autoFocus />
                <PwField label="Confirm password" value={confirm} onChange={setConfirm}
                  show={showPw} setShow={setShowPw} error={fieldErr.confirm} />

                {password.length > 0 && (
                  <div className={`text-[11px] font-medium ${strong ? "text-emerald-600" : "text-ink-mute"}`}>
                    {strong ? "✓ Strong password" : "Use 8+ chars with a letter & number"}
                  </div>
                )}

                <button type="submit" disabled={loading}
                  className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-brand-dark disabled:opacity-60">
                  {loading ? <><Loader2 className="size-4 animate-spin" /> Updating…</> : (
                    <>Update password <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function PwField({
  label, value, onChange, show, setShow, error, autoFocus,
}: {
  label: string; value: string; onChange: (v: string) => void;
  show: boolean; setShow: (v: boolean) => void; error?: string; autoFocus?: boolean;
}) {
  return (
    <label className="group block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-ink-mute">{label}</span>
      <span className={`flex items-center gap-2.5 rounded-xl border bg-white px-3.5 py-2.5 transition-colors focus-within:ring-2 ${
        error ? "border-rose-300 focus-within:border-rose-400 focus-within:ring-rose-200"
              : "border-hairline focus-within:border-brand focus-within:ring-brand/20"
      }`}>
        <Lock className={`size-4 shrink-0 ${error ? "text-rose-400" : "text-ink-mute group-focus-within:text-brand"}`} />
        <input type={show ? "text" : "password"} value={value} autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)} placeholder="At least 8 characters"
          className="input-base" autoComplete="new-password" />
        <button type="button" onClick={() => setShow(!show)} className="text-ink-mute hover:text-ink">
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </span>
      {error && (
        <span className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600">
          <AlertCircle className="size-3" /> {error}
        </span>
      )}
    </label>
  );
}
