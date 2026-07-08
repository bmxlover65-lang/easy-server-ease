import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { getPlan, inr } from "@/lib/plans";
import { Copy, Check, Eye, EyeOff, Download, MessageCircle, Mail, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/_authenticated/orders/$orderId")({
  head: () => ({ meta: [{ title: "Order details — VeloHost" }] }),
  component: OrderDetail,
});

type Order = { id: string; plan_id: string; status: string; amount_inr: number; billing: any; domain: string | null; created_at: string };
type Cred = { login_url: string; username: string; password: string; server_ip: string | null; nameservers: string[]; control_panel: string | null; notes: string | null };

function OrderDetail() {
  const { orderId } = Route.useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [cred, setCred] = useState<Cred | null>(null);
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: o } = await supabase.from("orders").select("*").eq("id", orderId).maybeSingle();
      setOrder(o as Order);
      const { data: c } = await supabase.from("credentials").select("*").eq("order_id", orderId).maybeSingle();
      setCred(c as Cred);
    })();
  }, [orderId]);

  if (!order) {
    return (
      <div className="min-h-screen bg-background">
        <SiteNav />
        <div className="mx-auto max-w-3xl px-6 py-16 text-center text-ink-mute">Loading order…</div>
      </div>
    );
  }

  const plan = getPlan(order.plan_id);

  function download() {
    if (!cred || !plan || !order) return;
    const text = [
      `VeloHost — ${plan.name}`,
      `Order ID: ${order.id}`,
      `Domain: ${order.domain ?? "—"}`,
      "",
      "=== Login Credentials ===",
      `Login URL: ${cred.login_url}`,
      `Username : ${cred.username}`,
      `Password : ${cred.password}`,
      `Server IP: ${cred.server_ip ?? "—"}`,
      `Panel    : ${cred.control_panel ?? "—"}`,
      "",
      "=== Nameservers ===",
      ...cred.nameservers.map((ns, i) => `NS${i + 1}: ${ns}`),
      "",
      cred.notes ?? "",
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `velohost-${order.id.slice(0, 8)}.txt`;
    a.click();
  }

  function whatsappLink() {
    if (!cred || !plan || !order) return "#";
    const wa = (order.billing?.whatsapp || "").replace(/[^\d]/g, "");
    const msg = encodeURIComponent(
      `Hello ${order.billing?.fullName ?? ""},\n\nYour VeloHost ${plan.name} is ready:\n\nLogin URL: ${cred.login_url}\nUsername: ${cred.username}\nPassword: ${cred.password}\nServer IP: ${cred.server_ip}\nNameservers: ${cred.nameservers.join(", ")}\n\n– VeloHost`
    );
    return `https://wa.me/${wa}?text=${msg}`;
  }

  function mailLink() {
    if (!cred || !plan || !order) return "#";
    const to = order.billing?.email ?? "";
    const subject = encodeURIComponent(`Your VeloHost ${plan.name} credentials`);
    const body = encodeURIComponent(
      `Hi ${order.billing?.fullName ?? ""},\n\nYour service is ready.\n\nLogin URL: ${cred.login_url}\nUsername: ${cred.username}\nPassword: ${cred.password}\nServer IP: ${cred.server_ip}\nNameservers: ${cred.nameservers.join(", ")}\n\nDNS setup guide: ${window.location.origin}/dns-guide\n\n– VeloHost`
    );
    return `mailto:${to}?subject=${subject}&body=${body}`;
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-4xl px-6 py-10 lg:px-8">
        <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-mute hover:text-brand">
          <ArrowLeft className="size-4" /> Back to dashboard
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold text-brand-dark">{plan?.name}</h1>
            <p className="mt-1 text-sm text-ink-mute">
              Order #{order.id.slice(0, 8)} · {new Date(order.created_at).toLocaleString()}
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${order.status === "active" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
            {order.status}
          </span>
        </div>

        {cred && (
          <>
            <div className="mt-8 rounded-2xl border border-brand/30 bg-white p-6 shadow-brand">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-brand-dark">Login credentials</h2>
                <div className="flex flex-wrap gap-2">
                  <button onClick={download} className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-semibold hover:bg-surface-muted">
                    <Download className="size-3.5" /> Download .txt
                  </button>
                  <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700">
                    <MessageCircle className="size-3.5" /> Send on WhatsApp
                  </a>
                  <a href={mailLink()} className="inline-flex items-center gap-1 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand">
                    <Mail className="size-3.5" /> Email me
                  </a>
                </div>
              </div>

              <div className="mt-4 grid gap-2">
                <CredRow label="Login URL" value={cred.login_url} />
                <CredRow label="Username" value={cred.username} />
                <CredRow label="Password" value={showPw ? cred.password : "••••••••••••••"} raw={cred.password}
                  action={
                    <button onClick={() => setShowPw((s) => !s)} className="rounded p-1 hover:bg-surface-muted">
                      {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  }
                />
                {cred.server_ip && <CredRow label="Server IP" value={cred.server_ip} />}
                {cred.control_panel && <CredRow label="Panel" value={cred.control_panel} />}
              </div>

              {cred.notes && <div className="mt-4 rounded-lg bg-surface-muted p-3 text-xs text-ink-soft">{cred.notes}</div>}
            </div>

            <div className="mt-6 rounded-2xl border border-hairline bg-white p-6">
              <h2 className="text-lg font-bold text-brand-dark">Nameservers / DNS</h2>
              <p className="mt-1 text-sm text-ink-mute">
                Point your domain to these nameservers, or follow the{" "}
                <Link to="/dns-guide" className="font-bold text-brand hover:underline">DNS setup guide</Link>.
              </p>
              <div className="mt-4 space-y-2">
                {cred.nameservers.map((ns, i) => (
                  <CredRow key={ns} label={`NS${i + 1}`} value={ns} />
                ))}
              </div>
            </div>
          </>
        )}

        <div className="mt-6 rounded-2xl border border-hairline bg-white p-6">
          <h2 className="text-lg font-bold text-brand-dark">Billing</h2>
          <div className="mt-3 grid gap-2 text-sm text-ink-soft md:grid-cols-2">
            <div><span className="text-ink-mute">Amount:</span> <strong>{inr(order.amount_inr)}/mo</strong></div>
            <div><span className="text-ink-mute">Domain:</span> {order.domain ?? "—"}</div>
            <div><span className="text-ink-mute">Name:</span> {order.billing?.fullName}</div>
            <div><span className="text-ink-mute">Email:</span> {order.billing?.email}</div>
            <div><span className="text-ink-mute">Phone:</span> {order.billing?.phone}</div>
            <div><span className="text-ink-mute">WhatsApp:</span> {order.billing?.whatsapp}</div>
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function CredRow({ label, value, raw, action }: { label: string; value: string; raw?: string; action?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-hairline bg-surface-muted px-3 py-2 font-mono text-sm">
      <span className="min-w-[100px] text-xs font-bold uppercase text-ink-mute">{label}</span>
      <code className="flex-1 truncate text-ink">{value}</code>
      {action}
      <button
        onClick={() => {
          navigator.clipboard.writeText(raw ?? value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="rounded p-1 text-brand-dark hover:bg-white"
      >
        {copied ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}
