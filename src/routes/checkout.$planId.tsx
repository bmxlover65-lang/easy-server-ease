import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { getPlan, inr } from "@/lib/plans";
import { createOrder } from "@/lib/orders.functions";
import { supabase } from "@/integrations/supabase/client";
import { Check, Loader2 } from "lucide-react";

export const Route = createFileRoute("/checkout/$planId")({
  head: () => ({
    meta: [
      { title: "Checkout — VeloHost" },
      { name: "description", content: "Complete your VeloHost order in seconds. Credentials delivered instantly." },
    ],
  }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const { planId } = Route.useParams();
  const plan = getPlan(planId);
  const navigate = useNavigate();
  const create = useServerFn(createOrder);
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: "", email: "", phone: "", whatsapp: "", address: "", domain: "",
  });

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setAuthed(!!data.user));
  }, []);

  if (!plan) {
    return (
      <div className="min-h-screen bg-background">
        <SiteNav />
        <div className="mx-auto max-w-2xl px-6 py-20 text-center">
          <h1 className="text-2xl font-bold text-brand-dark">Plan not found</h1>
          <Link to="/hosting" className="mt-4 inline-block text-brand underline">Browse plans</Link>
        </div>
        <SiteFooter />
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { orderId } = await create({ data: { planId, billing: form } });
      navigate({ to: "/orders/$orderId", params: { orderId } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order failed");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-6xl px-6 py-12 lg:px-8">
        <h1 className="text-3xl font-extrabold text-brand-dark">Checkout</h1>

        {authed === false && (
          <div className="mt-6 rounded-xl border border-brand/30 bg-brand/5 p-4 text-sm">
            You need an account to place an order.{" "}
            <Link
              to="/auth"
              search={{ next: `/checkout/${planId}` }}
              className="font-bold text-brand underline"
            >
              Sign in or create one
            </Link>
            .
          </div>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
          <form onSubmit={handleSubmit} className="rounded-2xl border border-hairline bg-white p-6">
            <h2 className="text-lg font-bold text-brand-dark">Billing details</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Field label="Full name" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} required />
              <Field label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} required />
              <Field label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} required />
              <Field label="WhatsApp (with country code)" placeholder="+91…" value={form.whatsapp} onChange={(v) => setForm({ ...form, whatsapp: v })} required />
              <Field label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} className="md:col-span-2" required />
              <Field label="Domain (optional)" placeholder="example.com" value={form.domain} onChange={(v) => setForm({ ...form, domain: v })} className="md:col-span-2" />
            </div>

            <div className="mt-5 rounded-xl border border-hairline bg-surface-muted p-4 text-xs text-ink-soft">
              Payment: This checkout is running in <strong>manual UPI/Bank</strong> mode. On order, credentials are generated instantly.
              Our team will contact you on WhatsApp with UPI/bank details to complete payment.
            </div>

            {error && <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

            <button
              type="submit"
              disabled={submitting || authed !== true}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-dark px-4 py-3 text-sm font-bold text-white transition-all hover:bg-brand disabled:opacity-50"
            >
              {submitting ? <><Loader2 className="size-4 animate-spin" /> Provisioning…</> : `Place order · ${inr(plan.priceInr)}`}
            </button>
          </form>

          <aside className="rounded-2xl border border-hairline bg-white p-6">
            <h2 className="text-lg font-bold text-brand-dark">Order summary</h2>
            <div className="mt-4 space-y-1">
              <div className="font-semibold text-ink">{plan.name}</div>
              <div className="text-sm text-ink-mute">{plan.tagline}</div>
            </div>
            <ul className="mt-4 space-y-1.5 text-sm text-ink-soft">
              {plan.features.slice(0, 6).map((f) => (
                <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 size-4 text-brand" /> {f}</li>
              ))}
            </ul>
            <div className="mt-5 flex items-baseline justify-between border-t border-hairline pt-4">
              <span className="text-sm text-ink-mute">Total (monthly)</span>
              <span className="text-2xl font-extrabold text-brand-dark">{inr(plan.priceInr)}</span>
            </div>
          </aside>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function Field({
  label, value, onChange, type = "text", placeholder, required, className = "",
}: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; required?: boolean; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-mute">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
    </label>
  );
}
