import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { getAvailablePlan, isWindowsVps, isSsdVps } from "@/lib/plans";
import { rdpPrice, RDP_LOCATIONS, RDP_OS_OPTIONS, RDP_TERMS } from "@/lib/rdp-pricing";
import { validatePromo } from "@/lib/promo.functions";
import { createOrder, CYCLE_META, cycleTotal, orderTotal, GST_INR, GATEWAY_FEE_INR, type BillingCycle } from "@/lib/orders.functions";
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_VPS_CONFIG, VPS_LOCATIONS, VPS_OS_OPTIONS, VPS_LICENSES, EXTRA_IP_INR, EXTRA_SPACE_INR_PER_GB,
  BACKUP_INR, MAX_EXTRA_IPS, MAX_EXTRA_SPACE_GB, vpsAddonsMonthly, vpsAddonLines, isValidHostname,
  suggestHostname, type VpsConfig, type VpsLicense,
} from "@/lib/vps-config";
import { ArrowRight, Check, ChevronLeft, Loader2, Search, ShoppingCart, Tag, Trash2, CreditCard, Globe2, AlertCircle, RefreshCw, Pencil, MapPin } from "lucide-react";

export const Route = createFileRoute("/checkout/$planId")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Checkout — HyperHost" },
      { name: "description", content: "Complete your HyperHost order in seconds. Credentials delivered instantly." },
    ],
  }),
  component: CheckoutPage,
});

type Step = 1 | 2 | 3 | 4 | 5;
type DomainChoice = "register" | "transfer" | "existing";

const STEPS: { id: Step; label: string }[] = [
  { id: 1, label: "Domain" },
  { id: 2, label: "Configure" },
  { id: 3, label: "Review" },
  { id: 4, label: "Your details" },
  { id: 5, label: "Payment" },
];

const TLDS = [".com", ".in", ".net", ".org", ".co", ".io", ".shop", ".store", ".tech"];
const COUNTRIES = ["India", "United States", "United Kingdom", "United Arab Emirates", "Singapore", "Germany", "Canada", "Australia"];

type BillingFields = {
  firstName: string; lastName: string; email: string; phone: string; whatsapp: string;
  company: string; address1: string; address2: string; city: string; state: string; postcode: string; country: string;
};
const INITIAL_B: BillingFields = {
  firstName: "", lastName: "", email: "", phone: "", whatsapp: "",
  company: "", address1: "", address2: "", city: "", state: "", postcode: "", country: "India",
};

const FIELD_LABELS: Record<keyof BillingFields, string> = {
  firstName: "First name", lastName: "Last name", email: "Email", phone: "Phone",
  whatsapp: "WhatsApp", company: "Company", address1: "Street address", address2: "Address line 2",
  city: "City", state: "State", postcode: "Postcode", country: "Country",
};

function CheckoutPage() {
  const { planId } = Route.useParams();
  const plan = getAvailablePlan(planId);
  const navigate = useNavigate();
  const create = useServerFn(createOrder);
  const checkPromo = useServerFn(validatePromo);

  const [authed, setAuthed] = useState<boolean | null>(null);
  const [step, setStep] = useState<Step>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefilled, setPrefilled] = useState(false);
  const [savedProfile, setSavedProfile] = useState<typeof INITIAL_B | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [addressEditing, setAddressEditing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Step 1: domain
  const [domainChoice, setDomainChoice] = useState<DomainChoice>("register");
  const [domainName, setDomainName] = useState("");
  const [tld, setTld] = useState(".com");
  const [domainChecked, setDomainChecked] = useState(false);

  // VPS-only server configuration
  const [vps, setVps] = useState<VpsConfig>(() => ({ ...DEFAULT_VPS_CONFIG, ...(plan && isWindowsVps(plan) ? { os: "Windows Server 2022", location: "Europe" } : {}) }));
  const setVpsField = <K extends keyof VpsConfig>(k: K, v: VpsConfig[K]) => setVps((c) => ({ ...c, [k]: v }));

  // Step 2: billing cycle
  const [cycle, setCycle] = useState<BillingCycle>("monthly");

  // Step 3: promo
  const [promoCode, setPromoCode] = useState("");
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoInfo, setPromoInfo] = useState<{ label: string; discountInr: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);

  // Step 4: personal + billing address
  const [b, setB] = useState(INITIAL_B);

  // Step 5: payment + notes
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [notes, setNotes] = useState("");

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      setAuthed(!!u.user);
      if (!u.user) { setSavedProfile(null); return; }
      const { data: p } = await supabase
        .from("profiles")
        .select("email, full_name, first_name, last_name, phone, whatsapp, company, address1, address2, city, state, postcode, country")
        .eq("id", u.user.id)
        .maybeSingle();
      const prof = (p ?? {}) as Record<string, string | null>;
      const nameParts = (prof.full_name ?? "").trim().split(/\s+/);
      const fn = prof.first_name || nameParts[0] || "";
      const ln = prof.last_name || nameParts.slice(1).join(" ") || "";
      const merged = {
        firstName: fn,
        lastName: ln,
        email: prof.email || u.user.email || "",
        phone: prof.phone || "",
        whatsapp: prof.whatsapp || "",
        company: prof.company || "",
        address1: prof.address1 || "",
        address2: prof.address2 || "",
        city: prof.city || "",
        state: prof.state || "",
        postcode: prof.postcode || "",
        country: prof.country || "India",
      };
      setSavedProfile(merged);
      // Only overwrite user edits on first load; on manual refresh we do overwrite.
    setB((prev) => (prev === INITIAL_B ? merged : prev));
      if (merged.address1 && merged.city && merged.postcode) setPrefilled(true);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  // Re-sync when auth state changes (e.g. user updates profile in another tab).
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "USER_UPDATED" || event === "SIGNED_IN") loadProfile();
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  function resetToSavedAddress() {
    if (!savedProfile) return;
    setB(savedProfile);
    setFieldErrors({});
    setAddressEditing(false);
  }



  const isVps = plan?.category === "vps";
  const isWindows = !!plan && isWindowsVps(plan);

  const fullDomain = useMemo(
    () =>
      isVps
        ? vps.hostname.trim().toLowerCase()
        : domainChoice === "register" || domainChoice === "transfer"
          ? `${domainName.trim().toLowerCase()}${tld}`
          : domainName.trim().toLowerCase(),
    [isVps, vps.hostname, domainChoice, domainName, tld]
  );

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

  const addonsMonthly = isVps ? vpsAddonsMonthly(vps) : 0;
  const addonLines = isVps ? vpsAddonLines(vps) : [];
  const rdpPricing = isWindows ? rdpPrice(plan.priceInr, addonsMonthly, vps.location, cycle) : null;
  const cycleChoices = (Object.keys(CYCLE_META) as BillingCycle[]).filter(c => isWindows || (c !== "biennially" && c !== "triennially"));
  const subtotal = rdpPricing?.subtotal ?? cycleTotal(plan.priceInr + addonsMonthly, cycle);
  const discount = promoApplied && promoInfo ? Math.min(promoInfo.discountInr, rdpPricing ? rdpPricing.setupFee : subtotal) : 0;
  const total = orderTotal(subtotal, discount);
  const monthly = rdpPricing?.monthly ?? (plan.priceInr + addonsMonthly);

  async function applyPromo() {
    const code = promoCode.trim();
    setPromoError(null);
    if (!code) { setPromoApplied(false); setPromoInfo(null); return; }
    setPromoBusy(true);
    try {
      const r = await checkPromo({ data: { code, amountInr: subtotal, category: plan!.category } });
      if (r.ok) {
        setPromoInfo({ label: r.label, discountInr: r.discountInr });
        setPromoApplied(true);
      } else {
        setPromoInfo(null); setPromoApplied(false); setPromoError(r.error);
      }
    } catch (e) {
      setPromoInfo(null); setPromoApplied(false);
      setPromoError(e instanceof Error ? e.message : "Could not validate this code");
    } finally {
      setPromoBusy(false);
    }
  }

  function validateBilling(): boolean {
    const errs: Record<string, string> = {};
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRe = /^[+\d][\d\s\-()]{5,}$/;
    if (!b.firstName.trim()) errs.firstName = "First name is required";
    if (!b.lastName.trim()) errs.lastName = "Last name is required";
    if (!emailRe.test(b.email.trim())) errs.email = "Enter a valid email address";
    if (!phoneRe.test(b.phone.trim())) errs.phone = "Enter a valid phone number";
    if (!phoneRe.test(b.whatsapp.trim())) errs.whatsapp = "Enter a valid WhatsApp number";
    if (b.address1.trim().length < 3) errs.address1 = "Street address is required";
    if (!b.city.trim()) errs.city = "City is required";
    if (!b.state.trim()) errs.state = "State is required";
    if (b.postcode.trim().length < 3) errs.postcode = "Enter a valid postcode";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function next() {
    setError(null);
    if (step === 1) {
      if (isVps) {
        if (!isValidHostname(vps.hostname)) return setError("Enter a valid hostname, e.g. srv1.yourdomain.com");
        if (vps.rootPassword.trim().length < 8) return setError(isWindows ? "Administrator password must be at least 8 characters." : "Root password must be at least 8 characters.");
      } else {
        if (!domainName.trim()) return setError("Enter a domain name.");
        if (!domainChecked) return setError("Click Check to verify the domain first.");
      }
    }
    if (step === 4) {
      if (!validateBilling()) return setError("Please fix the highlighted fields.");
    }
    setStep((s) => Math.min(5, (s + 1)) as Step);
    if (window.matchMedia("(max-width: 767px)").matches) {
      document.querySelector(".mobile-page-viewport")?.scrollTo({ top: 0, behavior: "smooth" });
    } else { window.scrollTo({ top: 0, behavior: "smooth" }); }
  }
  function back() {
    setError(null);
    setStep((s) => Math.max(1, (s - 1)) as Step);
    if (window.matchMedia("(max-width: 767px)").matches) {
      document.querySelector(".mobile-page-viewport")?.scrollTo({ top: 0, behavior: "smooth" });
    } else { window.scrollTo({ top: 0, behavior: "smooth" }); }
  }

  async function placeOrder() {
    if (authed !== true) {
      navigate({ to: "/auth", search: { next: `/checkout/${planId}` } });
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const { orderId } = await create({
        data: {
          planId, cycle, domainChoice, domain: fullDomain,
          promoCode: promoApplied ? promoCode : "",
          notes, paymentMethod,
          billing: b,
          ...(isVps ? { vpsConfig: vps } : {}),
        },
      });
      navigate({ to: "/orders/$orderId", params: { orderId } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order failed");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteNav />
      <section className="mx-auto max-w-6xl px-6 py-10 lg:px-8">
        {/* Stepper */}
        <div className="mb-8 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          {STEPS.map((raw, i) => {
            const s = raw.id === 1 && isVps ? { ...raw, label: "Server setup" } : raw;
            const active = step === s.id;
            const done = step > s.id;
            return (
              <div key={s.id} className="flex items-center gap-1.5">
                <div className={`flex items-center gap-2 rounded-full px-3 py-1.5 transition-colors ${
                  active ? "bg-brand text-white" : done ? "bg-brand/10 text-brand" : "bg-surface-muted text-ink-mute"
                }`}>
                  <span className={`flex size-5 items-center justify-center rounded-full text-[10px] ${
                    active ? "bg-white text-brand" : done ? "bg-brand text-white" : "bg-white text-ink-mute"
                  }`}>{done ? <Check className="size-3" /> : s.id}</span>
                  <span>{s.label}</span>
                </div>
                {i < STEPS.length - 1 && <span className="text-ink-mute">›</span>}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.6fr_1fr]">
          <div className="min-w-0">
            {step === 1 && isVps && (
              <StepCard title="Configure Server">
                <div className="inline-flex items-center gap-2 rounded-md bg-surface-muted px-3 py-1.5 text-xs">
                  <span className="text-ink-mute">Selected VPS:</span>
                  <span className="font-bold text-brand-dark">{plan.name}</span>
                </div>

                {isWindows && (
                  <div className="mt-6 space-y-5 rounded-2xl border border-hairline bg-white p-5 sm:p-6">
                    <div className="border-b border-hairline pb-4">
                      <p className="text-sm font-bold text-brand">Windows VPS / RDP</p>
                      <h2 className="mt-2 text-2xl font-extrabold text-brand-dark">{plan.name}</h2>
                      <span className="mt-3 inline-flex rounded-full bg-brand px-4 py-2 text-xs font-bold text-white">Selected Plan</span>
                    </div>
                    <label className="block text-sm font-semibold text-ink-soft">
                      Operating System
                      <select value={vps.os} onChange={(e) => setVpsField("os", e.target.value)} className="mt-2 min-h-14 w-full min-w-0 rounded-xl border border-hairline bg-surface-muted/40 px-3 py-3 text-base font-bold text-brand-dark focus-visible:outline-2 focus-visible:outline-brand">
                        {RDP_OS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </label>
                    <label className="block text-sm font-semibold text-ink-soft">
                      Server Location
                      <select value={vps.location} onChange={(e) => setVpsField("location", e.target.value)} className="mt-2 min-h-14 w-full min-w-0 rounded-xl border border-hairline bg-surface-muted/40 px-3 py-3 text-base font-bold text-brand-dark focus-visible:outline-2 focus-visible:outline-brand">
                        {(isWindows ? RDP_LOCATIONS : VPS_LOCATIONS).map((l) => <option key={l} value={l}>{l}{isWindows ? (l === "USA" ? " (+₹500/month)" : " (Free)") : ""}</option>)}
                      </select>
                    </label>
                    <label className="block text-sm font-semibold text-ink-soft">
                      Choose your billing cycle
                      <select value={cycle} onChange={(e) => setCycle(e.target.value as BillingCycle)} className="mt-2 min-h-14 w-full min-w-0 rounded-xl border border-hairline bg-surface-muted/40 px-3 py-3 text-base font-bold text-brand-dark focus-visible:outline-2 focus-visible:outline-brand">
                        {cycleChoices.map((c) => <option key={c} value={c}>{CYCLE_META[c].months} Months — {RDP_TERMS[c].setup ? `₹${RDP_TERMS[c].setup} setup` : "No setup fee"}{RDP_TERMS[c].discount ? ` — ${RDP_TERMS[c].discount}% discount` : ""}</option>)}
                      </select>
                    </label>
                  </div>
                )}
                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="text-sm font-semibold text-ink">Hostname</label>
                    <div className="mt-1.5 flex min-w-0 flex-col gap-2 min-[380px]:flex-row">
                      <input
                        value={vps.hostname}
                        onChange={(e) => setVpsField("hostname", e.target.value.replace(/\s+/g, "").toLowerCase())}
                        placeholder="srv1.yourdomain.com"
                        className="w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                      />
                      <button
                        type="button"
                        onClick={() => setVpsField("hostname", suggestHostname())}
                        className="min-h-11 shrink-0 rounded-lg border border-hairline px-3 text-xs font-bold text-ink-soft transition hover:border-brand hover:text-brand"
                      >
                        Generate
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-ink-mute">Used as your server&apos;s FQDN. No domain purchase needed for VPS.</p>
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-ink">{isWindows ? "Administrator Password" : "Root Password"}</label>
                    <input
                      type="text"
                      value={vps.rootPassword}
                      onChange={(e) => setVpsField("rootPassword", e.target.value)}
                      placeholder="Min. 8 characters"
                      className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                    <p className="mt-1 text-xs text-ink-mute">{isWindows ? "Windows license included. Your Administrator / RDP credentials are delivered after payment verification and setup." : "We deploy your VPS with this root/SSH password."}</p>
                  </div>
                </div>
              </StepCard>
            )}

            {step === 1 && !isVps && (
              <StepCard title="Choose a Domain">
                <div className="inline-flex items-center gap-2 rounded-md bg-surface-muted px-3 py-1.5 text-xs">
                  <span className="text-ink-mute">Selected Product:</span>
                  <span className="font-bold text-brand-dark">{plan.name}</span>
                </div>

                <div className="mt-6 rounded-xl border border-hairline bg-white p-5">
                  <div className="space-y-4">
                    <RadioRow name="dc" checked={domainChoice==="register"} onChange={()=>{setDomainChoice("register"); setDomainChecked(false);}} label="Register a new domain" />
                    <RadioRow name="dc" checked={domainChoice==="transfer"} onChange={()=>{setDomainChoice("transfer"); setDomainChecked(false);}} label="Transfer your domain from another registrar" />
                    <RadioRow name="dc" checked={domainChoice==="existing"} onChange={()=>{setDomainChoice("existing"); setDomainChecked(false);}} label="I will use my existing domain and update my nameservers" />
                  </div>
                </div>

                <div className="mt-4 overflow-hidden rounded-xl bg-gradient-to-r from-brand-dark to-brand p-5">
                  <div className="flex flex-col gap-3 md:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-mute" />
                      <input
                        value={domainName}
                        onChange={(e) => { setDomainName(e.target.value.replace(/\s+/g, "")); setDomainChecked(false); }}
                        placeholder={domainChoice === "existing" ? "yourdomain.com" : "Search domain"}
                        className="w-full rounded-lg bg-white pl-9 pr-3 py-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-white/40"
                      />
                    </div>
                    {domainChoice !== "existing" && (
                      <select
                        value={tld}
                        onChange={(e) => { setTld(e.target.value); setDomainChecked(false); }}
                        className="rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-ink outline-none md:w-32"
                      >
                        {TLDS.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => setDomainChecked(!!domainName.trim())}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-white/15 px-6 py-2.5 text-sm font-bold text-white ring-1 ring-white/30 backdrop-blur-sm transition hover:bg-white/25"
                    >
                      Check
                    </button>
                  </div>
                  {domainChecked && domainName.trim() && (
                    <div className="mt-3 flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm text-white">
                      <Check className="size-4" />
                      <span><strong>{fullDomain}</strong> is available and will be added to your order.</span>
                    </div>
                  )}
                </div>
              </StepCard>
            )}

            {step === 2 && (
              <StepCard title="Configure">
                <div className="rounded-xl border border-hairline bg-surface-muted p-5">
                  <div className="font-bold text-brand-dark">{plan.name}</div>
                  <p className="mt-2 text-sm text-ink-soft">
                    {plan.features.map((f, i) => (
                      <span key={f}>
                        <span className="text-brand">✓</span> {f}{i < plan.features.length - 1 ? "  " : ""}
                      </span>
                    ))}
                  </p>
                </div>

                {isVps && (
                  <>
                    <h3 className="mt-8 text-lg font-bold text-brand-dark">Configurable Options</h3>
                    <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <div>
                        <label className="text-sm font-semibold text-ink">Server Location</label>
                        <select
                          value={vps.location}
                          onChange={(e) => setVpsField("location", e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm outline-none focus:border-brand"
                        >
                          {(isWindows ? RDP_LOCATIONS : VPS_LOCATIONS).map((l) => <option key={l} value={l}>{l}{isWindows ? (l === "USA" ? " (+₹500/month)" : " (Free)") : ""}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-sm font-semibold text-ink">Operating System</label>
                        <select
                          value={vps.os}
                          onChange={(e) => setVpsField("os", e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-sm outline-none focus:border-brand"
                        >
                          {(isWindows ? RDP_OS_OPTIONS : VPS_OS_OPTIONS).map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                      <SliderField
                        label="Number of Extra IPs"
                        value={vps.extraIps}
                        max={MAX_EXTRA_IPS}
                        unit=""
                        note={`₹${EXTRA_IP_INR}/IP per month`}
                        onChange={(v) => setVpsField("extraIps", v)}
                      />
                      <SliderField
                        label={isWindows || (plan && isSsdVps(plan)) ? "Extra Space (GB SSD)" : "Extra Space (GB NVMe)"}
                        value={vps.extraSpaceGb}
                        max={MAX_EXTRA_SPACE_GB}
                        step={10}
                        unit=" GB"
                        note={`₹${EXTRA_SPACE_INR_PER_GB}/GB per month`}
                        onChange={(v) => setVpsField("extraSpaceGb", v)}
                      />
                    </div>

                    <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                      <div>
                        <div className="text-sm font-semibold text-ink">Control Panel License</div>
                        <div className="mt-2 space-y-2">
                          {VPS_LICENSES.map((l) => (
                            <label
                              key={l.id}
                              className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition ${
                                vps.license === l.id ? "border-brand bg-brand/5" : "border-hairline bg-white hover:border-brand/40"
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <input
                                  type="radio"
                                  name="vps-license"
                                  checked={vps.license === l.id}
                                  onChange={() => setVpsField("license", l.id as VpsLicense)}
                                  className="accent-[hsl(var(--brand))]"
                                />
                                {l.label}
                              </span>
                              <span className="font-semibold text-ink-soft">
                                {l.priceInr ? `₹${l.priceInr}.00` : "Free"}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink">Backup</div>
                        <label
                          className={`mt-2 flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition ${
                            vps.backup ? "border-brand bg-brand/5" : "border-hairline bg-white hover:border-brand/40"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={vps.backup}
                              onChange={(e) => setVpsField("backup", e.target.checked)}
                              className="accent-[hsl(var(--brand))]"
                            />
                            Daily Auto-backup
                          </span>
                          <span className="font-semibold text-ink-soft">₹{BACKUP_INR}.00</span>
                        </label>
                        <div className="mt-4 rounded-lg border border-hairline bg-surface-muted px-3 py-2.5 text-xs text-ink-soft">
                          <div className="flex items-center justify-between">
                            <span>Add-ons total</span>
                            <span className="font-bold text-brand-dark">₹{addonsMonthly.toLocaleString("en-IN")}.00 / mo</span>
                          </div>
                          <div className="mt-1">Hostname: <strong>{vps.hostname || "—"}</strong></div>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                <h3 className="mt-8 text-lg font-bold text-brand-dark">Choose Billing Cycle</h3>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {cycleChoices.map((c) => {
                    const meta = CYCLE_META[c];
                    const t = isWindows ? rdpPrice(plan.priceInr, addonsMonthly, vps.location, c).subtotal : cycleTotal(monthly, c);
                    const active = cycle === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCycle(c)}
                        className={`rounded-xl border p-4 text-left transition-all ${
                          active ? "border-brand bg-brand/5 ring-2 ring-brand/30" : "border-hairline bg-white hover:border-brand/40"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`flex size-4 items-center justify-center rounded-full border-2 ${active ? "border-brand" : "border-ink-mute/50"}`}>
                            {active && <span className="block size-2 rounded-full bg-brand" />}
                          </span>
                          <span className="font-bold text-ink">{meta.label}</span>
                        </div>
                        <div className="mt-2 text-lg font-extrabold text-brand-dark">₹{t.toLocaleString("en-IN")}.00 INR</div>
                        {isWindows && <div className="mt-1 text-xs font-semibold text-brand">Setup ₹{RDP_TERMS[c].setup} · Term discount {RDP_TERMS[c].discount}%</div>}
                        <div className="mt-1 text-xs text-ink-mute">
                          ₹{monthly.toLocaleString("en-IN")}/mo × {meta.months} {meta.months === 1 ? "month" : "months"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </StepCard>
            )}

            {step === 3 && (
              <StepCard title="Review & Checkout">
                <div className="overflow-hidden rounded-xl border border-hairline bg-white">
                  <div className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b border-hairline bg-surface-muted px-5 py-3 text-xs font-semibold uppercase tracking-wide text-ink-mute">
                    <div>Product / Options</div>
                    <div>Price / Cycle</div>
                    <div className="w-8" />
                  </div>
                  <div className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-5 py-4">
                    <div>
                      <div className="font-bold text-brand-dark">{plan.name}</div>
                      <div className="mt-0.5 text-sm text-brand">{fullDomain || "—"}</div>
                    </div>
                    <div className="rounded-md border border-hairline bg-white px-3 py-1.5 text-sm font-semibold">
                      ₹{total.toLocaleString("en-IN")}.00 INR / {CYCLE_META[cycle].label.toLowerCase()}
                    </div>
                    <button type="button" onClick={() => setStep(2)} className="text-ink-mute hover:text-brand" aria-label="Edit">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between border-t border-hairline bg-surface-muted px-5 py-3">
                    <Link to="/hosting" className="max-md:min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-white">
                      <ChevronLeft className="size-3.5" /> Continue Shopping
                    </Link>
                    <div className="text-xs text-ink-mute">1 item</div>
                  </div>
                </div>

                {/* Address summary — visible when profile fields are populated */}
                <div className="mt-6 overflow-hidden rounded-xl border border-hairline bg-white">
                  <div className="flex items-center justify-between gap-3 border-b border-hairline bg-surface-muted px-5 py-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-mute">
                      <MapPin className="size-3.5 text-brand" /> Billing & contact address
                    </div>
                    <button type="button" onClick={() => setStep(4)}
                      className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md border border-hairline bg-white px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-brand hover:text-brand">
                      <Pencil className="size-3" /> Edit
                    </button>
                  </div>
                  {hasAddress(b) ? (
                    <div className="grid grid-cols-1 gap-3 p-5 text-sm sm:grid-cols-2">
                      <SummaryRow label="Name" value={`${b.firstName} ${b.lastName}`.trim() || "—"} />
                      <SummaryRow label="Email" value={b.email || "—"} />
                      <SummaryRow label="Phone" value={b.phone || "—"} />
                      <SummaryRow label="WhatsApp" value={b.whatsapp || "—"} />
                      <SummaryRow label="Address" value={[b.address1, b.address2].filter(Boolean).join(", ") || "—"} className="sm:col-span-2" />
                      <SummaryRow label="City / State" value={[b.city, b.state].filter(Boolean).join(", ") || "—"} />
                      <SummaryRow label="Postcode / Country" value={[b.postcode, b.country].filter(Boolean).join(", ") || "—"} />
                    </div>
                  ) : (
                    <div className="p-5 text-sm text-ink-soft">
                      No address on file yet. Add it in the next step — we'll use it for this order.
                    </div>
                  )}
                </div>

                <h3 className="mt-8 text-lg font-bold text-brand-dark">Promotion</h3>
                <div className="mt-3 overflow-hidden rounded-xl bg-gradient-to-r from-brand-dark to-brand p-4">
                  <div className="flex flex-col gap-3 md:flex-row">
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-mute" />
                      <input
                        value={promoCode}
                        onChange={(e) => { setPromoCode(e.target.value.toUpperCase()); setPromoApplied(false); }}
                        placeholder="Enter promo code if you have one"
                        className="w-full rounded-lg bg-white pl-9 pr-3 py-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-white/40"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={applyPromo}
                      disabled={promoBusy}
                      className="inline-flex items-center justify-center rounded-lg bg-white/15 px-6 py-2.5 text-sm font-bold text-white ring-1 ring-white/30 transition hover:bg-white/25 disabled:opacity-60"
                    >
                      {promoBusy ? "Checking…" : "Validate Code"}
                    </button>
                  </div>
                  {promoApplied && promoInfo && (
                    <div className="mt-2 text-xs text-white/90">
                      ✓ <strong>{promoCode}</strong> applied — {promoInfo.label}. You save ₹{promoInfo.discountInr.toLocaleString("en-IN")} on this order.
                    </div>
                  )}
                  {promoError && (
                    <div className="mt-2 text-xs font-semibold text-amber-200">{promoError}</div>
                  )}
                </div>
              </StepCard>
            )}

            {step === 4 && (
              <StepCard title="Your Details">
                {authed === false && (
                  <div className="mb-4 rounded-xl border border-brand/30 bg-brand/5 p-4 text-sm">
                    <div className="flex items-center gap-2 font-semibold text-brand-dark">
                      <span className="flex size-4 items-center justify-center rounded-full border-2 border-brand/50" />
                      Existing Customer Login
                    </div>
                    <div className="mt-1 text-xs text-ink-soft">
                      Already have an account?{" "}
                      <Link to="/auth" search={{ next: `/checkout/${planId}` }} className="font-bold text-brand underline">Sign in here</Link>
                      . Otherwise, continue below and we'll create your account automatically after payment.
                    </div>
                  </div>
                )}

                {prefilled && authed && !addressEditing && (
                  <div className="mb-4 overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="size-4" /> This address will be used for this order
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={loadProfile} disabled={profileLoading}
                          className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md bg-white/70 px-2 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-white disabled:opacity-50">
                          <RefreshCw className={`size-3 ${profileLoading ? "animate-spin" : ""}`} /> Refresh
                        </button>
                        <button type="button" onClick={() => setAddressEditing(true)}
                          className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
                          <Pencil className="size-3" /> Edit for this order
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 p-4 text-xs text-emerald-900 sm:grid-cols-2">
                      <SummaryRow label="Name" value={`${b.firstName} ${b.lastName}`.trim() || "—"} tone="emerald" />
                      <SummaryRow label="Email" value={b.email || "—"} tone="emerald" />
                      <SummaryRow label="Phone" value={b.phone || "—"} tone="emerald" />
                      <SummaryRow label="WhatsApp" value={b.whatsapp || "—"} tone="emerald" />
                      <SummaryRow label="Address" value={[b.address1, b.address2].filter(Boolean).join(", ") || "—"} tone="emerald" className="sm:col-span-2" />
                      <SummaryRow label="City / State" value={[b.city, b.state].filter(Boolean).join(", ") || "—"} tone="emerald" />
                      <SummaryRow label="Postcode / Country" value={[b.postcode, b.country].filter(Boolean).join(", ") || "—"} tone="emerald" />
                    </div>
                  </div>
                )}

                {(!prefilled || !authed || addressEditing) && (
                  <div className="rounded-2xl border border-hairline bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-brand-dark">
                        <span className="flex size-4 items-center justify-center rounded-full border-2 border-brand">
                          <span className="block size-2 rounded-full bg-brand" />
                        </span>
                        {authed ? "Signed-in customer" : "Create a New Account"}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {authed && b.email && (
                          <span className="rounded-full bg-brand/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand">{b.email}</span>
                        )}
                        {savedProfile && addressEditing && (
                          <button type="button" onClick={resetToSavedAddress}
                            className="max-md:min-h-10 inline-flex items-center gap-1 rounded-md border border-hairline bg-white px-2 py-1 text-[11px] font-semibold text-ink-mute hover:border-brand hover:text-brand">
                            <RefreshCw className="size-3" /> Reset to saved
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] text-ink-mute">Fields marked <span className="font-semibold text-brand">*</span> are required.</p>

                    <h3 className="mt-5 text-base font-bold text-brand-dark">Personal Information</h3>
                    <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Field label="First Name" required value={b.firstName} onChange={(v)=>setB({...b, firstName:v})} error={fieldErrors.firstName} />
                      <Field label="Last Name" required value={b.lastName} onChange={(v)=>setB({...b, lastName:v})} error={fieldErrors.lastName} />
                      <Field label="Email Address" type="email" required value={b.email} onChange={(v)=>setB({...b, email:v})} error={fieldErrors.email} />
                      <Field label="Phone Number" required placeholder="+91 81234 56789" value={b.phone} onChange={(v)=>setB({...b, phone:v})} error={fieldErrors.phone} />
                      <Field label="WhatsApp Number" required placeholder="+91 81234 56789" value={b.whatsapp} onChange={(v)=>setB({...b, whatsapp:v})} error={fieldErrors.whatsapp} className="md:col-span-2" />
                    </div>

                    <h3 className="mt-6 text-base font-bold text-brand-dark">Billing Address</h3>
                    <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Field label="Company Name" value={b.company} onChange={(v)=>setB({...b, company:v})} placeholder="Optional" />
                      <Field label="Street Address" required value={b.address1} onChange={(v)=>setB({...b, address1:v})} error={fieldErrors.address1} />
                      <Field label="Street Address 2" value={b.address2} onChange={(v)=>setB({...b, address2:v})} placeholder="Optional" />
                      <Field label="City" required value={b.city} onChange={(v)=>setB({...b, city:v})} error={fieldErrors.city} />
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-mute">Country <span className="text-brand">*</span></span>
                        <select value={b.country} onChange={(e)=>setB({...b, country:e.target.value})}
                          className="w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20">
                          {COUNTRIES.map((c)=><option key={c}>{c}</option>)}
                        </select>
                      </label>
                      <Field label="State" required value={b.state} onChange={(v)=>setB({...b, state:v})} error={fieldErrors.state} />
                      <Field label="Postcode" required value={b.postcode} onChange={(v)=>setB({...b, postcode:v})} error={fieldErrors.postcode} />
                    </div>

                    {addressEditing && prefilled && (
                      <div className="mt-4 rounded-lg border border-brand/20 bg-brand/5 p-3 text-xs text-brand-dark">
                        Changes here apply to this order only. Your saved profile stays as-is.
                      </div>
                    )}
                  </div>
                )}
              </StepCard>
            )}

            {step === 5 && (
              <StepCard title="Payment Method">
                <div className="space-y-3">
                  <PaymentOption id="upi" active={paymentMethod==="upi"} onSelect={setPaymentMethod} title="UPI / QR (Manual)" desc="Pay via UPI apps — Google Pay, PhonePe, Paytm. We share UPI ID on WhatsApp." />
                  <PaymentOption id="bank" active={paymentMethod==="bank"} onSelect={setPaymentMethod} title="Bank Transfer (NEFT / IMPS)" desc="Direct bank transfer. Details shared on WhatsApp after order." />
                  <PaymentOption id="paytm" active={paymentMethod==="paytm"} onSelect={setPaymentMethod} title="PayTm PG" desc="Cards, wallets, netbanking via PayTm gateway. (Coming soon)" />
                </div>

                <h3 className="mt-8 text-lg font-bold text-brand-dark">Additional Notes</h3>
                <textarea
                  value={notes}
                  onChange={(e)=>setNotes(e.target.value)}
                  rows={5}
                  placeholder="You can enter any additional notes or information you want included with your order here…"
                  className="mt-3 w-full rounded-xl border border-hairline bg-white p-4 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                />

                <label className="mt-6 flex items-center justify-between rounded-xl border border-hairline bg-white p-4">
                  <span className="text-sm font-semibold text-ink">Receive product updates by email</span>
                  <span className="inline-flex items-center gap-2 rounded-full bg-brand px-3 py-1 text-[10px] font-bold uppercase text-white">On</span>
                </label>
              </StepCard>
            )}

            {error && <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

            <div className="mt-6 flex items-center justify-between">
              <button
                type="button"
                onClick={back}
                disabled={step === 1}
                className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-muted disabled:opacity-40"
              >
                <ChevronLeft className="size-4" /> Back
              </button>
              {step < 5 ? (
                <button
                  type="button"
                  onClick={next}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-dark px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand"
                >
                  Continue <ArrowRight className="size-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={placeOrder}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-dark px-6 py-2.5 text-sm font-bold text-white transition hover:bg-brand disabled:opacity-50"
                >
                  {submitting ? <><Loader2 className="size-4 animate-spin" /> Processing…</> : <>Complete Order <ArrowRight className="size-4" /></>}
                </button>
              )}
            </div>
          </div>

          {/* Sticky order summary */}
          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className={`overflow-hidden rounded-2xl shadow-xl ${isWindows ? "rdp-order-summary border border-hairline bg-white text-brand-dark" : "bg-gradient-to-br from-brand to-brand-dark text-white"}`}>
              <div className="flex items-center gap-2 px-6 pt-6 text-lg font-bold">
                <ShoppingCart className="size-5" /> Order Summary
              </div>

              <div className="mt-4 space-y-3 px-6 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">{plan.name}</div>
                    {fullDomain && <div className="text-xs text-white/70">{fullDomain}</div>}
                  </div>
                  <div className="whitespace-nowrap font-semibold">₹{(rdpPricing ? plan.priceInr * rdpPricing.months : subtotal).toLocaleString("en-IN")}.00 INR</div>
                </div>
                {rdpPricing && (
                  <div className="space-y-2 border-t border-hairline pt-3">
                    <div className="flex justify-between gap-3"><span>Location fee ({vps.location})</span><strong>₹{rdpPricing.locationTotal.toLocaleString("en-IN")}</strong></div>
                    <div className="flex justify-between gap-3"><span>Setup fee (one-time)</span><strong>₹{rdpPricing.setupFee}</strong></div>
                    {rdpPricing.termPriceAdjustment > 0 && <div className="flex justify-between gap-3"><span>Long-term list-price adjustment</span><strong>₹{rdpPricing.termPriceAdjustment.toLocaleString("en-IN")}</strong></div>}
                    <div className="flex justify-between gap-3"><span>Term discount ({rdpPricing.discountPercent}%)</span><strong>−₹{rdpPricing.termDiscount.toLocaleString("en-IN")}</strong></div>
                  </div>
                )}
                {addonLines.length > 0 && (
                  <div className="space-y-1 border-t border-white/10 pt-3 text-xs text-white/80">
                    {addonLines.filter(l => !isWindows || !l.label.startsWith("Server Location:")).map((l) => (
                      <div key={l.label} className="flex items-start justify-between gap-3">
                        <span>» {l.label}</span>
                        <span className="whitespace-nowrap">₹{(l.priceInr * (rdpPricing?.months ?? 1)).toLocaleString("en-IN")}.00</span>
                      </div>
                    ))}
                  </div>
                )}
                {discount > 0 && (
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-200">
                    <span>Promo {promoCode} ({promoInfo?.label})</span>
                    <span>− ₹{discount.toLocaleString("en-IN")}.00</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs text-white/80">
                  <span>GST</span>
                  <span>₹{GST_INR}.00</span>
                </div>
                <div className="flex items-center justify-between text-xs text-white/80">
                  <span>Gateway charge</span>
                  <span>₹{GATEWAY_FEE_INR}.00</span>
                </div>
              </div>

              <div className="mt-5 border-t border-white/15 px-6 py-4">
                <div className="text-xs uppercase tracking-wide text-white/70">Total Recurring</div>
                <div className="mt-1 flex items-center justify-between text-sm">
                  <span>{CYCLE_META[cycle].label}</span>
                  <span className="font-semibold">₹{(rdpPricing ? rdpPricing.recurring : total).toLocaleString("en-IN")}.00 INR</span>
                </div>
              </div>

              <div className="border-t border-white/15 bg-black/10 px-6 py-5">
                <div className="text-xs uppercase tracking-wide text-white/70">Total Due Today</div>
                <div className="mt-1 text-3xl font-extrabold">₹{total.toLocaleString("en-IN")}.00 INR</div>
              </div>

              <div className="px-6 pb-6 pt-4">
                {step < 5 ? (
                  <button
                    type="button"
                    onClick={next}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/95 px-4 py-3 text-sm font-bold text-brand-dark transition hover:bg-white"
                  >
                    Continue <ArrowRight className="size-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={placeOrder}
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/95 px-4 py-3 text-sm font-bold text-brand-dark transition hover:bg-white disabled:opacity-60"
                  >
                    {submitting ? <><Loader2 className="size-4 animate-spin" /> Processing…</> : <><CreditCard className="size-4" /> Checkout</>}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-hairline bg-white p-4 text-xs text-ink-soft">
              <div className="flex items-center gap-2 font-semibold text-brand-dark">
                <Globe2 className="size-4 text-brand" /> {isWindows ? "Payment-verified Windows setup" : "Instant setup"}
              </div>
              <p className="mt-1">{isWindows ? "Your real IP and Administrator / RDP credentials appear after payment approval and server setup." : "Credentials & nameservers appear in your dashboard right after checkout."}</p>
            </div>
          </aside>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

function StepCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight text-brand-dark">{title}</h1>
      <div className="mt-6">{children}</div>
    </div>
  );
}

function RadioRow({ name, checked, onChange, label }: { name: string; checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span className={`flex size-5 items-center justify-center rounded-full border-2 transition-colors ${checked ? "border-brand" : "border-ink-mute/40"}`}>
        {checked && <span className="block size-2.5 rounded-full bg-brand" />}
      </span>
      <span className={checked ? "font-semibold text-brand-dark" : "text-ink"}>{label}</span>
    </label>
  );
}

function PaymentOption({ id, active, onSelect, title, desc }: { id: string; active: boolean; onSelect: (id: string) => void; title: string; desc: string }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-all ${
        active ? "border-brand bg-brand/5 ring-2 ring-brand/20" : "border-hairline bg-white hover:border-brand/40"
      }`}
    >
      <span className={`mt-0.5 flex size-5 items-center justify-center rounded-full border-2 ${active ? "border-brand" : "border-ink-mute/40"}`}>
        {active && <span className="block size-2.5 rounded-full bg-brand" />}
      </span>
      <div>
        <div className="font-bold text-brand-dark">{title}</div>
        <div className="mt-0.5 text-xs text-ink-soft">{desc}</div>
      </div>
    </button>
  );
}

function Field({
  label, value, onChange, type = "text", placeholder, required, className = "", error,
}: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; required?: boolean; className?: string; error?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-mute">
        {label} {required && <span className="text-brand">*</span>}
      </span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-ink outline-none transition-colors focus:ring-2 ${
          error
            ? "border-rose-300 focus:border-rose-400 focus:ring-rose-200"
            : "border-hairline focus:border-brand focus:ring-brand/20"
        }`}
      />
      {error && (
        <span className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600">
          <AlertCircle className="size-3" /> {error}
        </span>
      )}
    </label>
  );
}

function SummaryRow({ label, value, className = "", tone = "default" }: { label: string; value: string; className?: string; tone?: "default" | "emerald" }) {
  const labelClass = tone === "emerald" ? "text-emerald-700/80" : "text-ink-mute";
  const valueClass = tone === "emerald" ? "text-emerald-900" : "text-ink";
  return (
    <div className={`min-w-0 ${className}`}>
      <div className={`text-[10px] font-bold uppercase tracking-wider ${labelClass}`}>{label}</div>
      <div className={`mt-0.5 truncate text-sm font-semibold ${valueClass}`}>{value}</div>
    </div>
  );
}

function hasAddress(b: BillingFields): boolean {
  return !!(b.address1?.trim() && b.city?.trim() && b.postcode?.trim());
}

function SliderField({ label, value, max, step = 1, unit = "", note, onChange }: {
  label: string; value: number; max: number; step?: number; unit?: string; note?: string; onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-ink">{label}</label>
        <span className="rounded-md bg-brand/10 px-2 py-0.5 text-xs font-bold text-brand">{value}{unit}</span>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full accent-[hsl(var(--brand))]"
      />
      <div className="mt-1 flex items-center justify-between text-[11px] text-ink-mute">
        <span>0</span>
        {note && <span>{note}</span>}
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}
