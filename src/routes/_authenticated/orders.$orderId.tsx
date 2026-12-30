import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { getPlan, inr } from "@/lib/plans";
import {
  Copy, Check, Eye, EyeOff, Download, MessageCircle, Mail, ArrowLeft,
  ExternalLink, Server, Globe, Cloud, Info, Clock, ShieldCheck,
  MapPin, User, Phone, Building2, FileText, Printer, Edit3, X, Send,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildReceiptText, renderReceiptPdf, ADMIN_WA,
  DEFAULT_CHANGE_TEMPLATE, loadChangeTemplate, saveChangeTemplate, renderChangeTemplate,
} from "@/lib/receipt";
import { useGstin } from "@/lib/use-gstin";



export const Route = createFileRoute("/_authenticated/orders/$orderId")({
  head: () => ({ meta: [{ title: "Order details — HyperHost" }] }),
  component: OrderDetail,
});

type Order = { id: string; plan_id: string; status: string; amount_inr: number; billing: any; domain: string | null; created_at: string; activated_at: string | null };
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
      const { data: c } = await supabase
        .from("credentials")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(1);
      setCred(((c ?? [])[0] as Cred | undefined) ?? null);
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
  const isActive = order.status === "active";
  const isPending = !isActive;

  function download() {
    if (!cred || !plan || !order) return;
    const text = [
      `HyperHost — ${plan.name}`,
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
    a.download = `hyperhost-${order.id.slice(0, 8)}.txt`;
    a.click();
  }

  function whatsappLink() {
    if (!cred || !plan || !order) return "#";
    const wa = (order.billing?.whatsapp || "").replace(/[^\d]/g, "");
    const msg = encodeURIComponent(
      `Hello ${order.billing?.fullName ?? ""},\n\nYour HyperHost ${plan.name} is ready:\n\nUsername: ${cred.username}\nPassword: ${cred.password}\nServer IP: ${cred.server_ip}\nNameservers: ${cred.nameservers.join(", ")}\n\n– HyperHost`
    );
    return `https://wa.me/${wa}?text=${msg}`;
  }

  function mailLink() {
    if (!cred || !plan || !order) return "#";
    const to = order.billing?.email ?? "";
    const subject = encodeURIComponent(`Your HyperHost ${plan.name} credentials`);
    const body = encodeURIComponent(
      `Hi ${order.billing?.fullName ?? ""},\n\nYour service is ready.\n\nUsername: ${cred.username}\nPassword: ${cred.password}\nServer IP: ${cred.server_ip}\nNameservers: ${cred.nameservers.join(", ")}\n\nDNS setup guide: ${window.location.origin}/dns-guide\n\n– HyperHost`
    );
    return `mailto:${to}?subject=${subject}&body=${body}`;
  }

  return (
    <div className="min-h-screen bg-background">
      <style>{`
        @media print {
          @page { margin: 14mm; }
          body { background: #fff !important; }
          .no-print, nav, footer { display: none !important; }
          .print-area { box-shadow: none !important; }
          .print-break-avoid { break-inside: avoid; }
        }
      `}</style>
      <div className="no-print"><SiteNav /></div>
      <section className="mx-auto max-w-5xl px-6 py-10 lg:px-8 print-area">
        <Link to="/dashboard" className="no-print mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-mute hover:text-brand max-md:mb-1 max-md:min-h-11">
          <ArrowLeft className="size-4" /> Back to dashboard
        </Link>


        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold text-brand-dark">{plan?.name}</h1>
            <p className="mt-1 text-sm text-ink-mute">
              Order #{order.id.slice(0, 8).toUpperCase()} · {new Date(order.created_at).toLocaleString()}
            </p>
          </div>
          <StatusBadge status={order.status} />
        </div>

        <StatusTimeline order={order} />



        {/* PENDING PAYMENT (customer needs to pay) */}
        {isPending && order.status === "pending_payment" && (
          <div className="mt-8 overflow-hidden rounded-2xl border-2 border-amber-300 bg-white shadow-brand">
            <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-6 py-4">
              <Clock className="size-6 text-amber-600" />
              <div>
                <div className="font-bold text-amber-900">Payment not yet completed</div>
                <div className="text-xs text-amber-800/80">
                  Your credentials, server IP and login access will unlock the moment your payment is verified.
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="text-sm text-ink-soft">
                <div className="text-xs uppercase tracking-wide text-ink-mute">Amount due</div>
                <div className="text-2xl font-extrabold text-brand-dark">{inr(order.amount_inr)}.00</div>
                <div className="mt-1">Domain: <strong>{order.domain}</strong></div>
              </div>
              <Link
                to="/pay/$orderId"
                params={{ orderId: order.id }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-dark px-6 py-3 text-sm font-bold text-white transition hover:bg-brand"
              >
                Complete Payment <ExternalLink className="size-4" />
              </Link>
            </div>
            <div className="border-t border-amber-100 bg-amber-50/40 px-6 py-3 text-xs text-amber-900/80">
              <ShieldCheck className="mr-1 inline size-3.5" />
              For your safety, we never reveal server credentials before payment reconciliation completes.
            </div>
          </div>
        )}

        {/* AWAITING ADMIN APPROVAL */}
        {order.status === "payment_review" && (
          <div className="mt-8 overflow-hidden rounded-2xl border-2 border-blue-300 bg-white shadow-brand">
            <div className="flex items-center gap-3 border-b border-blue-200 bg-blue-50 px-6 py-4">
              <ShieldCheck className="size-6 text-blue-600" />
              <div>
                <div className="font-bold text-blue-900">Payment received — awaiting verification</div>
                <div className="text-xs text-blue-800/80">
                  Our team has been notified. Once we confirm your payment against UPI <strong>payjha@fam</strong>, your service activates automatically and your credentials will appear right here.
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
              <div className="rounded-lg bg-surface-muted p-3 text-xs">
                <div className="text-ink-mute">Payment reference</div>
                <div className="mt-1 font-mono text-sm text-brand-dark">{order.billing?.payment?.txnRef ?? "—"}</div>
              </div>
              <div className="rounded-lg bg-surface-muted p-3 text-xs">
                <div className="text-ink-mute">Method</div>
                <div className="mt-1 font-semibold text-brand-dark uppercase">{order.billing?.payment?.method ?? "—"}</div>
              </div>
            </div>
          </div>
        )}

        {/* ACTIVE STATE — credentials + Cloudflare + nameservers */}
        {isActive && cred && (
          <>
            {/* Login button + username/password/panel */}
            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr]">
              <div className="rounded-2xl border-2 border-brand/40 bg-white p-6 shadow-brand">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand">
                  <Server className="size-4" /> Your Control Panel
                </div>
                <h2 className="mt-1 text-xl font-extrabold text-brand-dark">
                  {cred.control_panel} Access
                </h2>
                <p className="mt-1 text-sm text-ink-mute">
                  Click the button to log in — credentials auto-fill in your browser. URL is hidden for security.
                </p>

                <a
                  href={cred.login_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-dark px-6 py-4 text-base font-bold text-white transition hover:bg-brand"
                >
                  <ExternalLink className="size-5" /> Login to {cred.control_panel}
                </a>

                <div className="mt-5 flex flex-wrap gap-2">
                  <button onClick={download} className="max-md:min-h-10 inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-semibold hover:bg-surface-muted">
                    <Download className="size-3.5" /> Download .txt
                  </button>
                  <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="max-md:min-h-10 inline-flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700">
                    <MessageCircle className="size-3.5" /> WhatsApp
                  </a>
                  <a href={mailLink()} className="max-md:min-h-10 inline-flex items-center gap-1 rounded-lg bg-brand-dark px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand">
                    <Mail className="size-3.5" /> Email
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-hairline bg-white p-6">
                <div className="text-xs font-bold uppercase tracking-wide text-ink-mute">Credentials</div>
                <div className="mt-3 space-y-2">
                  <CredRow label="Username" value={cred.username} />
                  <CredRow
                    label="Password"
                    value={showPw ? cred.password : "••••••••••••••"}
                    raw={cred.password}
                    action={
                      <button onClick={() => setShowPw((s) => !s)} aria-label={showPw ? "Hide password" : "Show password"} className="max-md:size-10 max-md:shrink-0 rounded p-1 hover:bg-surface-muted">
                        {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    }
                  />
                  {cred.server_ip && <CredRow label="Server IP" value={cred.server_ip} />}
                  <CredRow label="Panel" value={cred.control_panel ?? "cPanel"} />
                </div>
                {cred.notes && <div className="mt-4 rounded-lg bg-surface-muted p-3 text-xs text-ink-soft">{cred.notes}</div>}
              </div>
            </div>

            {/* Cloudflare setup — HIGHLIGHTED FIRST */}
            {cred.server_ip && (
              <div className="mt-6 overflow-hidden rounded-2xl border-2 border-orange-300 bg-white shadow-brand">
                <div className="flex items-center gap-3 border-b border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50 px-6 py-4">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-orange-500 text-white">
                    <Cloud className="size-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wide text-orange-700">Recommended — Do this first</div>
                    <div className="text-lg font-extrabold text-brand-dark">Point <span className="text-orange-600">{order.domain}</span> via Cloudflare</div>
                  </div>
                </div>
                <div className="p-6">
                  <p className="text-sm text-ink-soft">
                    Cloudflare gives you free SSL, CDN caching and DDoS protection. Add these DNS records inside Cloudflare, then set your domain's nameservers to Cloudflare's at your registrar.
                  </p>

                  <div className="scroll-x-hint mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-surface-muted text-xs uppercase tracking-wide text-ink-mute">
                        <tr>
                          <th className="rounded-l-lg px-3 py-2">Type</th>
                          <th className="px-3 py-2">Name</th>
                          <th className="px-3 py-2">Content</th>
                          <th className="rounded-r-lg px-3 py-2">Proxy</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono text-xs">
                        <DnsRow type="A" name="@" content={cred.server_ip} proxy="Proxied ☁︎" />
                        <DnsRow type="A" name="www" content={cred.server_ip} proxy="Proxied ☁︎" />
                        <DnsRow type="A" name="mail" content={cred.server_ip} proxy="DNS only" />
                        <DnsRow type="MX" name="@" content={`mail.${order.domain} (priority 10)`} proxy="DNS only" />
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <StepBox n={1} title="Add site to Cloudflare" body={`Go to dash.cloudflare.com → Add a Site → enter ${order.domain} → Free plan.`} />
                    <StepBox n={2} title="Add the DNS records" body="Copy each row above into Cloudflare DNS. Turn the orange cloud ON for @ and www." />
                    <StepBox n={3} title="Copy Cloudflare nameservers" body="Cloudflare will show you 2 nameservers (e.g. dana.ns.cloudflare.com)." />
                    <StepBox n={4} title="Update at your registrar" body="Log in to GoDaddy / Namecheap / BigRock and replace the nameservers with Cloudflare's. Propagation ~30 min." />
                  </div>

                  <a
                    href="https://dash.cloudflare.com/sign-up"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600"
                  >
                    <ExternalLink className="size-4" /> Open Cloudflare Dashboard
                  </a>
                </div>
              </div>
            )}

            {/* Direct nameservers (fallback) */}
            <div className="mt-6 rounded-2xl border border-hairline bg-white p-6">
              <div className="flex items-center gap-2 text-brand-dark">
                <Globe className="size-5 text-brand" />
                <h2 className="text-lg font-bold">Or — Point nameservers directly</h2>
              </div>
              <p className="mt-1 text-sm text-ink-mute">
                Prefer not to use Cloudflare? Set these two nameservers at your registrar. See the{" "}
                <Link to="/dns-guide" className="font-bold text-brand hover:underline">DNS setup guide</Link>.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {cred.nameservers.map((ns, i) => (
                  <CredRow key={ns} label={`NS${i + 1}`} value={ns} />
                ))}
              </div>
            </div>
          </>
        )}

        {/* Address used for this order */}
        <AddressSummary order={order} />

        {/* Receipt actions: print, PDF, email, address correction */}
        <ReceiptActions order={order} plan={plan} cred={cred} />

        {/* Billing summary */}
        <div className="mt-6 rounded-2xl border border-hairline bg-white p-6 print-break-avoid">
          <h2 className="text-lg font-bold text-brand-dark">Billing</h2>
          <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-ink-soft md:grid-cols-2">
            <div><span className="text-ink-mute">Amount:</span> <strong>{inr(order.amount_inr)}</strong> / {order.billing?.cycle ?? "monthly"}</div>
            <div><span className="text-ink-mute">Domain:</span> {order.domain ?? "—"}</div>
            {order.billing?.payment?.txnRef && (
              <div className="md:col-span-2 mt-2 rounded-lg bg-green-50 p-2 text-xs text-green-800">
                <Check className="mr-1 inline size-3" /> Payment verified · Ref{" "}
                <code className="font-mono">{order.billing.payment.txnRef}</code> · via {order.billing.payment.method?.toUpperCase()}
              </div>
            )}
          </div>
        </div>
      </section>
      <div className="no-print"><SiteFooter /></div>
    </div>
  );
}


function StatusTimeline({ order }: { order: Order }) {
  const payment = order.billing?.payment ?? {};
  const steps = [
    { key: "placed",   label: "Order placed",         at: order.created_at },
    { key: "paid",     label: "Payment submitted",    at: payment.submittedAt ?? null },
    { key: "verified", label: "Payment verified",     at: payment.verifiedAt ?? null },
    { key: "active",   label: "Service activated",    at: order.activated_at },
  ];
  const activeIndex = order.status === "active" ? 3 : order.status === "payment_review" ? 1 : order.status === "pending_payment" ? 0 : 0;
  return (
    <div className="mt-6 rounded-2xl border border-hairline bg-white p-5">
      <div className="mb-3 text-xs font-bold uppercase tracking-wide text-ink-mute">Order timeline</div>
      <ol className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-0">
        {steps.map((s, i) => {
          const done = i <= activeIndex && (i === 0 || !!s.at || i <= activeIndex);
          const isCurrent = i === activeIndex && order.status !== "active";
          const complete = i < activeIndex || (i === activeIndex && order.status === "active");
          return (
            <div key={s.key} className="flex flex-1 items-center gap-3 sm:flex-col sm:gap-1 sm:text-center">
              <div className="flex items-center gap-3 sm:flex-col sm:gap-1">
                <div className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${complete ? "bg-green-500 text-white" : isCurrent ? "bg-amber-400 text-white animate-pulse" : "bg-slate-200 text-slate-500"}`}>
                  {complete ? "✓" : i + 1}
                </div>
                <div className="text-left sm:text-center">
                  <div className={`text-xs font-bold ${done ? "text-brand-dark" : "text-ink-mute"}`}>{s.label}</div>
                  <div className="text-[10px] text-ink-mute">{s.at ? new Date(s.at as string).toLocaleString() : (isCurrent ? "In progress" : "—")}</div>
                </div>
              </div>
              {i < steps.length - 1 && <div className={`hidden sm:block h-0.5 flex-1 ${i < activeIndex ? "bg-green-500" : "bg-slate-200"}`} />}
            </div>
          );
        })}
      </ol>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {

  const map: Record<string, { label: string; cls: string }> = {
    active:           { label: "Active",             cls: "bg-green-100 text-green-700" },
    pending_payment:  { label: "Payment Pending",    cls: "bg-amber-100 text-amber-800" },
    payment_review:   { label: "Verifying Payment",  cls: "bg-blue-100 text-blue-700" },
    provisioning:     { label: "Provisioning",       cls: "bg-blue-100 text-blue-700" },
    cancelled:        { label: "Cancelled",          cls: "bg-red-100 text-red-700" },
  };
  const s = map[status] ?? { label: status, cls: "bg-slate-100 text-slate-700" };
  return <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${s.cls}`}>{s.label}</span>;
}

function StepBox({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <div className="rounded-xl border border-hairline bg-surface-muted p-4">
      <div className="flex items-center gap-2 text-xs font-bold text-brand-dark">
        <span className="flex size-5 items-center justify-center rounded-full bg-orange-500 text-white">{n}</span>
        {title}
      </div>
      <p className="mt-1 text-xs text-ink-soft">{body}</p>
    </div>
  );
}

function DnsRow({ type, name, content, proxy }: { type: string; name: string; content: string; proxy: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <tr className="border-b border-hairline last:border-0">
      <td className="px-3 py-2"><span className="rounded bg-brand/10 px-2 py-0.5 font-bold text-brand">{type}</span></td>
      <td className="px-3 py-2">{name}</td>
      <td className="px-3 py-2">
        <button
          onClick={() => { navigator.clipboard.writeText(content); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
          className="inline-flex max-md:min-h-10 items-center gap-1.5 rounded border border-hairline bg-white px-2 py-1 hover:border-brand"
        >
          {content} {copied ? <Check className="size-3 text-green-600" /> : <Copy className="size-3 text-ink-mute" />}
        </button>
      </td>
      <td className="px-3 py-2 text-ink-soft">{proxy}</td>
    </tr>
  );
}

function CredRow({ label, value, raw, action }: { label: string; value: string; raw?: string; action?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-hairline bg-surface-muted px-3 py-2 font-mono text-sm">
      <span className="w-20 shrink-0 text-xs font-bold uppercase text-ink-mute sm:w-[100px]">{label}</span>
      <code className="min-w-0 flex-1 truncate text-ink">{value}</code>
      {action}
      <button
        onClick={() => { navigator.clipboard.writeText(raw ?? value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
        className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center rounded p-1 text-brand-dark hover:bg-white"
      >
        {copied ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}

function AddressSummary({ order }: { order: Order }) {
  const b = order.billing ?? {};
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const line2Parts = [b.city, b.state, b.postalCode].filter(Boolean);
  const addressLines = [
    b.fullName,
    b.company,
    b.street,
    line2Parts.join(", "),
    b.country,
  ].filter(Boolean) as string[];

  const contactLines = [
    b.email && `Email: ${b.email}`,
    b.phone && `Phone: ${b.phone}`,
    b.whatsapp && `WhatsApp: ${b.whatsapp}`,
  ].filter(Boolean) as string[];

  const fullText = [
    `Order #${order.id.slice(0, 8).toUpperCase()}`,
    "",
    "Billing Address:",
    ...addressLines,
    "",
    ...contactLines,
  ].join("\n");

  async function copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      toast.success(`${key} copied`);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      toast.error("Could not copy");
    }
  }

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedAll(true);
      toast.success("Full address copied");
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      toast.error("Could not copy");
    }
  }

  const Row = ({ icon: Icon, label, value }: { icon: any; label: string; value?: string | null }) => {
    if (!value) return null;
    const isCopied = copiedField === label;
    return (
      <div className="flex items-start gap-3 rounded-lg border border-hairline bg-surface-muted/60 px-3 py-2.5">
        <Icon className="mt-0.5 size-4 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">{label}</div>
          <div className="mt-0.5 break-words text-sm font-medium text-brand-dark">{value}</div>
        </div>
        <button
          onClick={() => copy(label, value)}
          className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center rounded p-1.5 text-ink-mute hover:bg-white hover:text-brand-dark"
          aria-label={`Copy ${label}`}
        >
          {isCopied ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
        </button>
      </div>
    );
  };

  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-hairline bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-gradient-to-r from-brand/5 to-transparent px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-brand-dark text-white">
            <MapPin className="size-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-brand-dark">Address used for this order</h2>
            <p className="text-xs text-ink-mute">This is the exact billing snapshot captured at checkout.</p>
          </div>
        </div>
        <button
          onClick={copyAll}
          className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-bold text-brand-dark hover:border-brand hover:bg-brand/5"
        >
          {copiedAll ? <Check className="size-3.5 text-green-600" /> : <FileText className="size-3.5" />}
          {copiedAll ? "Copied" : "Copy all"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 p-5 sm:p-6 md:grid-cols-2">
        <Row icon={User} label="Full name" value={b.fullName} />
        <Row icon={Building2} label="Company" value={b.company} />
        <Row icon={Mail} label="Email" value={b.email} />
        <Row icon={Phone} label="Phone" value={b.phone} />
        <Row icon={MessageCircle} label="WhatsApp" value={b.whatsapp} />
        <Row icon={MapPin} label="Street" value={b.street} />
        <Row icon={MapPin} label="City" value={b.city} />
        <Row icon={MapPin} label="State" value={b.state} />
        <Row icon={MapPin} label="Postal code" value={b.postalCode} />
        <Row icon={Globe} label="Country" value={b.country} />
      </div>

      {addressLines.length > 0 && (
        <div className="border-t border-hairline bg-surface-muted/40 px-5 py-4 sm:px-6">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-wide text-ink-mute">Formatted address</div>
          <div className="flex items-start justify-between gap-3">
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-brand-dark">
{addressLines.join("\n")}
            </pre>
            <button
              onClick={() => copy("Address", addressLines.join("\n"))}
              className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center shrink-0 rounded p-1.5 text-ink-mute hover:bg-white hover:text-brand-dark"
              aria-label="Copy formatted address"
            >
              {copiedField === "Address" ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const CHANGE_WINDOW_HOURS = 24;

function ReceiptActions({ order, plan, cred }: { order: Order; plan: any; cred: Cred | null }) {
  const gstin = useGstin();
  const [openChange, setOpenChange] = useState(false);

  const hoursSince = (Date.now() - new Date(order.created_at).getTime()) / 36e5;
  const canChange = hoursSince <= CHANGE_WINDOW_HOURS;
  const hoursLeft = Math.max(0, Math.ceil(CHANGE_WINDOW_HOURS - hoursSince));

  function handlePrint() { window.print(); }

  function handlePdf() {
    const doc = renderReceiptPdf(order, cred, gstin ? { gstin } : {});
    doc.save(`hyperhost-receipt-${order.id.slice(0, 8)}.pdf`);
    toast.success("PDF receipt downloaded");
  }

  function handleEmail() {
    const to = order.billing?.email ?? "";
    if (!to) { toast.error("No email on file"); return; }
    const subject = encodeURIComponent(`HyperHost Receipt — Order #${order.id.slice(0, 8).toUpperCase()}`);
    const body = encodeURIComponent(buildReceiptText(order, cred));
    window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
    toast.success("Opening your email app…");
  }

  return (
    <div className="mt-6 rounded-2xl border border-hairline bg-white p-5 sm:p-6 print-break-avoid no-print">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-extrabold text-brand-dark">Receipt & actions</h2>
          <p className="mt-0.5 text-xs text-ink-mute">
            Preview, print, download PDF, email a copy, or request an address correction. Print, PDF and email use the exact same address summary.
          </p>
        </div>
        {canChange ? (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-800">
            Address edit open · {hoursLeft}h left
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600">
            Edit window closed
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Link
          to="/orders/$orderId/receipt"
          params={{ orderId: order.id }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-dark px-4 py-2.5 text-sm font-bold text-white hover:bg-brand"
        >
          <FileText className="size-4" /> Preview receipt
        </Link>
        <button onClick={handlePrint} className="inline-flex items-center justify-center gap-2 rounded-xl border border-hairline bg-white px-4 py-2.5 text-sm font-bold text-brand-dark hover:border-brand hover:bg-brand/5">
          <Printer className="size-4" /> Print
        </button>
        <button onClick={handlePdf} className="inline-flex items-center justify-center gap-2 rounded-xl border border-hairline bg-white px-4 py-2.5 text-sm font-bold text-brand-dark hover:border-brand hover:bg-brand/5">
          <Download className="size-4" /> Download PDF
        </button>
        <button onClick={handleEmail} className="inline-flex items-center justify-center gap-2 rounded-xl border border-hairline bg-white px-4 py-2.5 text-sm font-bold text-brand-dark hover:border-brand hover:bg-brand/5">
          <Mail className="size-4" /> Email receipt
        </button>
        <button
          onClick={() => canChange ? setOpenChange(true) : toast.error(`Address change window closed (${CHANGE_WINDOW_HOURS}h). Contact support.`)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${canChange ? "border border-brand/40 bg-brand/5 text-brand-dark hover:bg-brand/10" : "border border-hairline bg-surface-muted text-ink-mute cursor-not-allowed"}`}
        >
          <Edit3 className="size-4" /> Address change
        </button>
      </div>


      {openChange && (
        <AddressChangeModal
          order={order}
          onClose={() => setOpenChange(false)}
        />
      )}
    </div>
  );
}

function AddressChangeModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const b = order.billing ?? {};
  const [form, setForm] = useState({
    fullName: b.fullName ?? "",
    phone: b.phone ?? "",
    street: b.street ?? "",
    city: b.city ?? "",
    state: b.state ?? "",
    postalCode: b.postalCode ?? "",
    country: b.country ?? "India",
    reason: "",
  });
  const [template, setTemplate] = useState<string>(DEFAULT_CHANGE_TEMPLATE);
  const [showTpl, setShowTpl] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => { setTemplate(loadChangeTemplate()); }, []);

  const vars = useMemo(() => ({
    orderId: order.id.slice(0, 8).toUpperCase(),
    customerName: b.fullName ?? "—",
    customerEmail: b.email ?? "—",
    fullName: form.fullName,
    phone: form.phone,
    street: form.street,
    city: form.city,
    state: form.state,
    postalCode: form.postalCode,
    country: form.country,
    reasonLine: form.reason ? `Reason: ${form.reason}` : "",
  }), [order.id, b.fullName, b.email, form]);

  const preview = useMemo(() => renderChangeTemplate(template, vars), [template, vars]);

  function submit() {
    if (!form.street || !form.city) { toast.error("Street and city are required"); return; }
    saveChangeTemplate(template);
    const url = `https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(preview)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setSent(true);
    toast.success("Request sent to support on WhatsApp");
  }

  function resetTpl() {
    setTemplate(DEFAULT_CHANGE_TEMPLATE);
    saveChangeTemplate(DEFAULT_CHANGE_TEMPLATE);
    toast.success("Template reset to default");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="w-full max-w-lg overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <div>
            <div className="text-sm font-extrabold text-brand-dark">Request address correction</div>
            <div className="text-xs text-ink-mute">We review requests within the {CHANGE_WINDOW_HOURS}h window.</div>
          </div>
          <button onClick={onClose} className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center rounded p-1 text-ink-mute hover:bg-surface-muted"><X className="size-4" /></button>
        </div>
        <div className="max-h-[70vh] space-y-3 overflow-y-auto p-5">
          {(["fullName","phone","street","city","state","postalCode","country"] as const).map((k) => (
            <label key={k} className="block">
              <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">{k}</span>
              <input
                value={(form as any)[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                className="mt-1 w-full rounded-lg border border-hairline bg-surface-muted px-3 py-2 text-sm outline-none focus:border-brand focus:bg-white"
              />
            </label>
          ))}
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Reason (optional)</span>
            <textarea
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              rows={2}
              className="mt-1 w-full rounded-lg border border-hairline bg-surface-muted px-3 py-2 text-sm outline-none focus:border-brand focus:bg-white"
            />
          </label>

          <div className="rounded-xl border border-hairline bg-surface-muted/50 p-3">
            <div className="flex items-center justify-between">
              <button onClick={() => setShowTpl((s) => !s)} className="text-[11px] font-bold uppercase tracking-wide text-brand-dark hover:underline">
                {showTpl ? "Hide" : "Customize"} WhatsApp template
              </button>
              {showTpl && (
                <button onClick={resetTpl} className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-mute hover:text-brand-dark">
                  <RotateCcw className="size-3" /> Reset
                </button>
              )}
            </div>
            {showTpl && (
              <>
                <p className="mt-1 text-[11px] text-ink-mute">
                  Placeholders: <code>{"{{orderId}}"}</code>, <code>{"{{fullName}}"}</code>, <code>{"{{street}}"}</code>, <code>{"{{city}}"}</code>, <code>{"{{state}}"}</code>, <code>{"{{postalCode}}"}</code>, <code>{"{{country}}"}</code>, <code>{"{{phone}}"}</code>, <code>{"{{customerName}}"}</code>, <code>{"{{customerEmail}}"}</code>, <code>{"{{reasonLine}}"}</code>.
                </p>
                <textarea
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  rows={8}
                  className="mt-2 w-full rounded-lg border border-hairline bg-white px-3 py-2 font-mono text-xs outline-none focus:border-brand"
                />
              </>
            )}
            <div className="mt-2 rounded-lg border border-hairline bg-white p-3">
              <div className="text-[10px] font-bold uppercase tracking-wide text-ink-mute">Preview</div>
              <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-brand-dark">{preview}</pre>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-hairline bg-surface-muted/50 px-5 py-3">
          <button onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-bold text-ink-soft hover:bg-white">Cancel</button>
          <button onClick={submit} className="inline-flex items-center gap-2 rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white hover:bg-brand">
            {sent ? <Check className="size-4" /> : <Send className="size-4" />}
            {sent ? "Resend" : "Send request"}
          </button>
        </div>
      </div>
    </div>
  );
}

