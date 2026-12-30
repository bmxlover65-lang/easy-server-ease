// Server-only core for Shulker VPS provisioning + reseller pricing.
// Verified live action names (form-encoded API):
//   list_services · list_regions · list_tiers · create_instance · info
//   start · stop · reboot · suspend · resume · change_root_password

import { shulkerCall, shulkerData, getShulkerConfig, pickField, ShulkerError, type ShulkerConfig } from "./shulker.server";
import { PLANS, isWindowsVps } from "./plans";
import { strongPassword, notifyTelegram } from "./whm.server";

export type ShulkerTier = "eco" | "std" | "perf" | "pwr";

/** Every VPS is named under our own domain, never a random provider string. */
export const VPS_DOMAIN = "hyperhostbe.com";

/** All service records currently on the reseller account. */
async function listServices(cfg?: ShulkerConfig | null): Promise<any[]> {
  const d = shulkerData<any>(await shulkerCall("list_services", {}, cfg));
  return Array.isArray(d) ? d : Array.isArray(d?.services) ? d.services : [];
}

async function listServiceIds(cfg?: ShulkerConfig | null): Promise<string[]> {
  return (await listServices(cfg)).map((s) => pickField(s, ["service_id", "id"])).filter(Boolean);
}

/**
 * After a gateway error, find the VPS that Shulker may have created anyway —
 * either a brand-new service id, or one carrying our alias/hostname.
 */
async function findNewService(
  cfg: ShulkerConfig | null | undefined,
  before: Set<string>,
  alias: string,
  hostname: string,
): Promise<any | null> {
  try {
    const list = await listServices(cfg);
    const match =
      list.find((s) => {
        const id = pickField(s, ["service_id", "id"]);
        return id && !before.has(id);
      }) ??
      list.find((s) => [pickField(s, ["alias", "service_alias", "name"]), pickField(s, ["hostname"])].some((v) => v && (v === alias || v === hostname)));
    if (!match) return null;
    const id = pickField(match, ["service_id", "id"]);
    if (!id) return null;
    try {
      return shulkerData<any>(await shulkerCall("info", { service_id: id }, cfg));
    } catch {
      return match;
    }
  } catch {
    return null;
  }
}


/**
 * Public IPv4 for a service. The provider's flat `ip` field can be the private
 * NAT address (10.x), so the primary entry in `ips[]` wins.
 */
export function publicIp(obj: any): string {
  const list: any[] = Array.isArray(obj?.ips) ? obj.ips : [];
  const primary = list.find((x) => x?.primary) ?? list.find((x) => !/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(String(x?.ip ?? "")));
  const candidates = [
    obj?.serververse_attached_ip,
    primary?.ip,
    obj?.primary?.ip,
    obj?.ipv4,
    obj?.primary_ip,
    obj?.main_ip,
    obj?.ip,
  ];
  for (const c of candidates) {
    const v = String(c ?? "").trim();
    if (v && !/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(v)) return v;
  }
  return String(obj?.ip ?? "").trim();
}

export type TierPrices = { ram_price_gb: number; cpu_price_core: number; disk_price_gb: number };

export type ResellerPricing = {
  /** Profit we keep on every VPS order, in ₹ / month. */
  marginInr: number;
  /** GST charged to the customer at checkout, in ₹. */
  gstInr: number;
  /** Payment-gateway fee charged to the customer, in ₹. */
  gatewayInr: number;
  /** Default Shulker tier used when an order does not specify one. */
  defaultTier: ShulkerTier;
  /** Default region for new servers. */
  defaultRegion: string;
  /** Default OS image slug. */
  defaultOs: string;
  /** Create the VPS automatically the moment an admin approves the order. */
  autoProvisionOnApprove: boolean;
};

export const DEFAULT_PRICING: ResellerPricing = {
  marginInr: 500,
  gstInr: 15,
  gatewayInr: 10,
  defaultTier: "eco",
  defaultRegion: "India",
  defaultOs: "ubuntu-2404",
  autoProvisionOnApprove: true,
};

export async function getResellerPricing(): Promise<ResellerPricing> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("integration_settings").select("value").eq("key", "reseller_pricing").maybeSingle();
    const v = (data?.value ?? {}) as Partial<ResellerPricing>;
    return { ...DEFAULT_PRICING, ...v };
  } catch {
    return DEFAULT_PRICING;
  }
}

/** Live per-core / per-GB rates straight from the reseller API. */
export async function fetchTierRates(): Promise<Record<string, TierPrices>> {
  const res = shulkerData<any>(await shulkerCall("list_tiers"));
  const tiers = res?.tiers ?? res ?? {};
  const out: Record<string, TierPrices> = {};
  for (const [k, v] of Object.entries<any>(tiers)) {
    if (v?.prices) out[k] = v.prices as TierPrices;
  }
  return out;
}

export function tierCost(prices: TierPrices, vcpu: number, ramGb: number, diskGb: number) {
  return Math.round(
    (prices.cpu_price_core * vcpu + prices.ram_price_gb * ramGb + prices.disk_price_gb * diskGb) * 100,
  ) / 100;
}

export type ProvisionInput = {
  orderId: string;
  actorId: string;
  actorEmail?: string | null;
  tier?: ShulkerTier;
  region?: string;
  osImage?: string;
  hostname?: string;
  rootPassword?: string;
};

export type ProvisionStepLite = { key: string; label: string; status: "ok" | "failed"; detail?: string; ms?: number };

export type ProvisionResult = {
  ok: boolean;
  steps: ProvisionStepLite[];
  serviceId: string;
  ip: string;
  username: string;
  password: string;
  costInr: number | null;
  walletAfter: number | null;
  failedStep: string | null;
  error: string | null;
};

/**
 * Creates the VPS on Shulker, stores the credentials, activates the order,
 * notifies Telegram and emails the customer. Never throws — returns a timeline.
 */
export async function provisionOrderOnShulker(input: ProvisionInput): Promise<ProvisionResult> {
  const steps: ProvisionStepLite[] = [];
  const track = async <T,>(key: string, label: string, fn: () => Promise<T>): Promise<T> => {
    const t0 = Date.now();
    try {
      const out = await fn();
      steps.push({ key, label, status: "ok", ms: Date.now() - t0 });
      return out;
    } catch (err) {
      steps.push({ key, label, status: "failed", detail: (err as Error).message, ms: Date.now() - t0 });
      throw err;
    }
  };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let serviceId = "";
  let costInr: number | null = null;
  let walletAfter: number | null = null;

  try {
    const pricing = await getResellerPricing();

    const cfg = await track("config", "Reading Shulker connection", async () => {
      const c = await getShulkerConfig();
      if (!c) throw new Error("Shulker is not configured. Save the reseller token in Admin → WHM server.");
      return c;
    });

    await track("reach", "Contacting shulker.in", async () => {
      await shulkerCall("list_services", {}, cfg);
    });

    const order = await track("order", "Loading order & billing details", async () => {
      const { data: o } = await supabaseAdmin
        .from("orders").select("id, user_id, plan_id, status, billing, domain").eq("id", input.orderId).maybeSingle();
      if (!o) throw new Error("Order not found");
      return o;
    });

    const billing = (order.billing ?? {}) as Record<string, any>;
    if (billing["shulker"]?.serviceId) {
      throw new Error(`A Shulker VPS (service #${billing["shulker"].serviceId}) is already attached to this order.`);
    }

    const plan = PLANS.find((p) => p.id === order.plan_id);
    if (!plan) throw new Error("Plan unavailable");
    if (isWindowsVps(plan)) throw new Error("SSD Windows / RDP plans require manual provider setup; Shulker Linux provisioning is disabled for them.");
    if (plan.category !== "vps") throw new Error("Shulker provisioning is only for VPS orders — use WHM automation for hosting.");

    const vpsCfg = (billing["vpsConfig"] ?? {}) as Record<string, any>;
    // Catalog plans use both camelCase and snake_case spec keys — read either.
    const sp = plan.specs as Record<string, any>;
    // Tier priority: admin override → what the customer configured → the tier the plan is mapped to → global default.
    const tier = (input.tier || (vpsCfg["tier"] as ShulkerTier) || (sp["tier"] as ShulkerTier) || pricing.defaultTier) as ShulkerTier;
    const vcpu = Math.max(1, Number(sp["vcpu"] ?? sp["cpu"] ?? 1));
    const ramGb = Math.max(1, Number(sp["ramGb"] ?? sp["ram_gb"] ?? 1));
    const diskGb = Math.max(10, Number(sp["storageGb"] ?? sp["storage_gb"] ?? 20) + Number(vpsCfg["extraSpaceGb"] ?? 0));
    const hostname = String(
      input.hostname || vpsCfg["hostname"] || `vps-${order.id.slice(0, 8).toLowerCase()}.${VPS_DOMAIN}`,
    ).trim();
    const rootPassword = input.rootPassword || String(vpsCfg["rootPassword"] || "") || strongPassword(16);
    const osImage = String(input.osImage || vpsCfg["osSlug"] || pricing.defaultOs).trim();
    const region = String(input.region || vpsCfg["region"] || pricing.defaultRegion).trim();

    // Our own domain-style server name, e.g. vps-3f2a91c4.hyperhostbe.com
    const alias = `vps-${order.id.slice(0, 8).toLowerCase()}.${VPS_DOMAIN}`;

    await track("validate", "Validating VPS parameters", async () => {
      if (ramGb > 96 || vcpu > 32 || diskGb > 1000) throw new Error("Plan exceeds the reseller limits (32 cores / 96 GB RAM / 1000 GB disk).");
    });

    const created = await track("create", `Creating VPS (${tier} · ${vcpu}C / ${ramGb}G / ${diskGb}GB)`, async () => {
      const payload = {
        tier,
        cpu_cores: vcpu,
        ram_gb: ramGb,
        disk_gb: diskGb,
        region: region || undefined,
        os: osImage || undefined,
        hostname: hostname || undefined,
        alias,
        service_alias: alias,
        root_password: rootPassword,
      };

      // Snapshot existing services so a gateway timeout can be reconciled
      // instead of accidentally creating (and paying for) a second VPS.
      let before = new Set<string>();
      try { before = new Set(await listServiceIds(cfg)); } catch { /* best effort */ }

      const attempt = async () => shulkerData<any>(await shulkerCall<any>("create_instance", payload, cfg));

      try {
        return await attempt();
      } catch (err) {
        const e = err as ShulkerError;
        if (!e?.transient) throw err;

        // Shulker's gateway hiccuped — the VPS may still have been created.
        await new Promise((r) => setTimeout(r, 8000));
        const adopted = await findNewService(cfg, before, alias, hostname);
        if (adopted) return adopted;

        // Nothing was created: safe to try once more.
        try {
          return await attempt();
        } catch (err2) {
          await new Promise((r) => setTimeout(r, 8000));
          const late = await findNewService(cfg, before, alias, hostname);
          if (late) return late;
          throw err2;
        }
      }
    });



    serviceId = pickField(created, ["service_id", "id"]);
    const vnc = created?.vnc_info ?? {};
    let ip = publicIp(created);
    let returnedPassword = pickField({ ...created, ...vnc }, ["root_password", "password"]);
    costInr = Number(created?.total_cost ?? NaN);
    walletAfter = Number(created?.wallet_balance_after ?? NaN);
    if (!Number.isFinite(costInr)) costInr = null;
    if (!Number.isFinite(walletAfter)) walletAfter = null;

    if (serviceId && (!ip || !returnedPassword)) {
      await track("details", "Fetching assigned IP & login details", async () => {
        const info = shulkerData<any>(await shulkerCall("info", { service_id: serviceId }, cfg));
        if (!ip) ip = publicIp(info);
        if (!returnedPassword) returnedPassword = pickField(info, ["root_password", "password"]);
      });
    }

    // Boot it so the customer receives a running server.
    await track("boot", "Powering on the server", async () => {
      await shulkerCall("start", { service_id: serviceId }, cfg);
    }).catch(() => undefined);

    // If the VM came up behind NAT only, try to attach a public IP (if the reseller API allows it).
    if (serviceId && (!ip || /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(ip))) {
      await track("attachip", "Requesting a public IP", async () => {
        await shulkerCall("attach_ip", { service_id: serviceId }, cfg);
        await new Promise((r) => setTimeout(r, 4000));
        const info = shulkerData<any>(await shulkerCall("info", { service_id: serviceId }, cfg));
        const pub = publicIp(info);
        if (pub && !/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(pub)) ip = pub;
      }).catch(() => undefined);
    }

    // Guarantee a working root login: if the provider did not hand one back,
    // force our own password onto the box so the customer always gets real access.
    if (!returnedPassword && serviceId) {
      await track("rootpw", "Setting the root password", async () => {
        const res = shulkerData<any>(await shulkerCall("change_root_password", { service_id: serviceId, root_password: rootPassword }, cfg));
        returnedPassword = pickField(res, ["root_password", "password"]) || rootPassword;
      }).catch(() => undefined);
    }

    const password = returnedPassword || rootPassword;
    const osLabel = String(vnc?.os_label || osImage);

    const fin = await finalizeOrderActivation({
      order, billing, plan, pricing, input, track,
      serviceId, tier, region, osLabel, hostname, alias,
      vcpu, ramGb, diskGb, ip, password, costInr, walletAfter,
    });
    return { ok: true, steps, serviceId, ip: fin.ip, username: "root", password, costInr, walletAfter, failedStep: null, error: null };
  } catch (err) {
    const failed = steps.find((s) => s.status === "failed");
    try {
      await supabaseAdmin.from("audit_log").insert({
        order_id: input.orderId, actor_id: input.actorId, actor_email: input.actorEmail ?? null,
        action: "shulker_provision_failed", category: "system",
        details: { failedStep: failed?.key ?? "unknown", reason: (err as Error).message, serviceId },
      });
    } catch { /* best effort */ }
    return {
      ok: false, steps, serviceId, ip: "", username: "", password: "", costInr, walletAfter,
      failedStep: failed?.key ?? "unknown", error: (err as Error).message,
    };
  }
}

type TrackFn = <T>(key: string, label: string, fn: () => Promise<T>) => Promise<T>;

/** Shared tail: save credentials, activate the order, audit + Telegram + customer email. */
async function finalizeOrderActivation(args: {
  order: any; billing: Record<string, any>; plan: any; pricing: ResellerPricing;
  input: ProvisionInput; track: TrackFn;
  serviceId: string; tier: string; region: string; osLabel: string; hostname: string; alias: string;
  vcpu: number; ramGb: number; diskGb: number; ip: string; password: string;
  costInr: number | null; walletAfter: number | null;
}): Promise<{ ip: string }> {
  const { order, billing, plan, pricing, input, track, serviceId, tier, region, osLabel, hostname, alias, vcpu, ramGb, diskGb, password, costInr, walletAfter } = args;
  const ip = args.ip || "Pending — check Shulker panel";
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  await track("credentials", "Saving customer credentials", async () => {
    await supabaseAdmin.from("credentials").delete().eq("order_id", order.id);
    const { error } = await supabaseAdmin.from("credentials").insert({
      order_id: order.id,
      user_id: order.user_id,
      login_url: `ssh://root@${ip}:22`,
      username: "root",
      password,
      server_ip: ip,
      nameservers: [`${ip}:22`],
      control_panel: "SSH / HyperHost Cloud VPS",
      notes: `Auto-provisioned (${tier} tier · ${osLabel}). Server name: ${alias}. Root SSH access — change the password after first login. Service ID: ${serviceId || "n/a"}`,
    });
    if (error) throw new Error(error.message);
  });

  await track("activate", "Activating the order", async () => {
    const payment = (billing["payment"] ?? {}) as Record<string, unknown>;
    const { error } = await supabaseAdmin.from("orders").update({
      status: "active",
      activated_at: new Date().toISOString(),
      billing: {
        ...billing,
        shulker: {
          serviceId, tier, region, osImage: osLabel, osLabel, hostname, alias,
          vcpu, ramGb, diskGb,
          costInr, walletAfter,
          marginInr: pricing.marginInr,
          provisionedAt: new Date().toISOString(),
        },
        payment: { ...payment, status: "verified", verifiedAt: new Date().toISOString(), verifiedBy: input.actorId },
      },
    }).eq("id", order.id);
    if (error) throw new Error(error.message);
  });

  await track("notify", "Logging & notifying", async () => {
    await supabaseAdmin.from("audit_log").insert({
      order_id: order.id, actor_id: input.actorId, actor_email: input.actorEmail ?? null,
      action: "shulker_vps_created", category: "credentials",
      details: { serviceId, tier, vcpu, ramGb, diskGb, hostname, ip, costInr, walletAfter, message: "VPS auto-created via reseller API" },
    });
    await notifyTelegram(
      `⚡ <b>VPS AUTO-PROVISIONED</b>\n` +
      `🧾 Order <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
      `📦 ${plan.name} · tier ${tier}\n` +
      `🖥 ${vcpu} vCPU · ${ramGb} GB · ${diskGb} GB\n` +
      `🌐 IP <code>${ip}</code>\n🔑 root / <code>${password}</code>\n` +
      `🆔 Service <code>${serviceId || "n/a"}</code>\n` +
      `💸 Cost ₹${costInr ?? "—"} · Wallet left ₹${walletAfter ?? "—"}\n✅ Status: ACTIVE`,
    );
  });

  const customerEmail: string | undefined = billing["email"];
  if (customerEmail) {
    try {
      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
      await sendTemplateEmail("vps-credentials", customerEmail, {
        idempotencyKey: `vps-credentials-${order.id}`,
        templateData: {
          customerName: billing["fullName"] ?? undefined,
          planName: plan.name,
          orderId: order.id.slice(0, 8).toUpperCase(),
          hostname,
          os: osLabel,
          location: region || plan.specs.location || undefined,
          serverIp: ip,
          sshPort: "22",
          username: "root",
          password,
          panel: "SSH / HyperHost Cloud VPS",
          loginUrl: `ssh://root@${ip}:22`,
          notes: "Root SSH access. Change the password immediately after first login.",
        },
      });
    } catch (e) {
      console.error("VPS credential email failed", e);
    }
  }
  return { ip };
}

/**
 * Adopt a VPS that already exists on the reseller account (e.g. Shulker created
 * it but its gateway returned 502, so the order never learned the service id).
 * Finds it by explicit serviceId or by matching plan specs, resets the root
 * password so we hold real credentials, then finalizes the order.
 */
export async function adoptExistingShulkerService(input: ProvisionInput & { serviceId?: string }): Promise<ProvisionResult> {
  const steps: ProvisionStepLite[] = [];
  const track: TrackFn = async (key, label, fn) => {
    const t0 = Date.now();
    try {
      const out = await fn();
      steps.push({ key, label, status: "ok", ms: Date.now() - t0 });
      return out;
    } catch (err) {
      steps.push({ key, label, status: "failed", detail: (err as Error).message, ms: Date.now() - t0 });
      throw err;
    }
  };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let serviceId = "";
  try {
    const pricing = await getResellerPricing();
    const cfg = await track("config", "Reading Shulker connection", async () => {
      const c = await getShulkerConfig();
      if (!c) throw new Error("Shulker is not configured.");
      return c;
    });

    const order = await track("order", "Loading order", async () => {
      const { data: o } = await supabaseAdmin
        .from("orders").select("id, user_id, plan_id, status, billing, domain").eq("id", input.orderId).maybeSingle();
      if (!o) throw new Error("Order not found");
      if ((o.billing as any)?.shulker?.serviceId) throw new Error("Order already has a Shulker service attached.");
      return o;
    });

    const plan = PLANS.find((p) => p.id === order.plan_id);
    if (!plan) throw new Error("Plan unavailable");
    if (isWindowsVps(plan)) throw new Error("SSD Windows / RDP plans require manual provider setup; Shulker Linux provisioning is disabled for them.");
    const sp = plan.specs as Record<string, any>;
    const billing = (order.billing ?? {}) as Record<string, any>;
    const vpsCfg = (billing["vpsConfig"] ?? {}) as Record<string, any>;
    const tier = (input.tier || (vpsCfg["tier"] as string) || (sp["tier"] as string) || pricing.defaultTier);
    const vcpu = Math.max(1, Number(sp["vcpu"] ?? sp["cpu"] ?? 1));
    const ramGb = Math.max(1, Number(sp["ramGb"] ?? sp["ram_gb"] ?? 1));
    const diskGb = Math.max(10, Number(sp["storageGb"] ?? sp["storage_gb"] ?? 20) + Number(vpsCfg["extraSpaceGb"] ?? 0));
    const region = String(input.region || vpsCfg["region"] || pricing.defaultRegion).trim();
    const osLabel = String(input.osImage || vpsCfg["os"] || pricing.defaultOs).trim();
    const alias = `vps-${order.id.slice(0, 8).toLowerCase()}.${VPS_DOMAIN}`;
    const hostname = String(input.hostname || vpsCfg["hostname"] || alias).trim();

    const found = await track("find", "Locating the existing VPS on Shulker", async () => {
      if (input.serviceId) {
        return shulkerData<any>(await shulkerCall("info", { service_id: input.serviceId }, cfg));
      }
      const list = await listServices(cfg);
      const norm = (s: any) => ({
        id: pickField(s, ["service_id", "id"]),
        cpu: Number(pickField(s, ["cpu_cores", "vcpu", "cores", "cpu"]) ?? NaN),
        ram: Number(pickField(s, ["ram_gb", "ram"]) ?? NaN),
        disk: Number(pickField(s, ["disk_gb", "disk"]) ?? NaN),
        tier: String(pickField(s, ["tier", "plan_tier"]) ?? "").toLowerCase(),
      });
      const match = list.map(norm).find((s) =>
        s.id && s.cpu === vcpu && s.ram === ramGb && s.disk === diskGb &&
        (!s.tier || s.tier === String(tier).toLowerCase()));
      if (!match?.id) throw new Error(`No unattached Shulker service matches ${vcpu}C/${ramGb}G/${diskGb}GB (${tier}). Create it or pass a service id.`);
      return shulkerData<any>(await shulkerCall("info", { service_id: match.id }, cfg));
    });

    serviceId = pickField(found, ["service_id", "id"]) || input.serviceId || "";
    if (!serviceId) throw new Error("Shulker did not return a service id for the matched VPS.");

    let ip = publicIp(found);
    // Public IP behind NAT? Ask Shulker to attach one.
    if (!ip || /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(ip)) {
      await track("attachip", "Requesting a public IP", async () => {
        await shulkerCall("attach_ip", { service_id: serviceId }, cfg);
        await new Promise((r) => setTimeout(r, 4000));
        const info = shulkerData<any>(await shulkerCall("info", { service_id: serviceId }, cfg));
        const pub = publicIp(info);
        if (pub && !/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(pub)) ip = pub;
      }).catch(() => undefined);
    }

    await track("boot", "Powering on the server", async () => {
      await shulkerCall("start", { service_id: serviceId }, cfg);
    }).catch(() => undefined);

    // We never saw this VM's root password — force our own so the customer gets real access.
    const rootPassword = input.rootPassword || String(vpsCfg["rootPassword"] || "") || strongPassword(16);
    const password = await track("rootpw", "Setting the root password", async () => {
      const res = shulkerData<any>(await shulkerCall("change_root_password", { service_id: serviceId, root_password: rootPassword }, cfg));
      return pickField(res, ["root_password", "password"]) || rootPassword;
    });

    const fin = await finalizeOrderActivation({
      order, billing, plan, pricing, input, track,
      serviceId, tier, region, osLabel, hostname, alias,
      vcpu, ramGb, diskGb, ip, password,
      costInr: null, walletAfter: null,
    });
    return { ok: true, steps, serviceId, ip: fin.ip, username: "root", password, costInr: null, walletAfter: null, failedStep: null, error: null };
  } catch (err) {
    const failed = steps.find((s) => s.status === "failed");
    try {
      await supabaseAdmin.from("audit_log").insert({
        order_id: input.orderId, actor_id: input.actorId, actor_email: input.actorEmail ?? null,
        action: "shulker_adopt_failed", category: "system",
        details: { failedStep: failed?.key ?? "unknown", reason: (err as Error).message, serviceId },
      });
    } catch { /* best effort */ }
    return { ok: false, steps, serviceId, ip: "", username: "", password: "", costInr: null, walletAfter: null, failedStep: failed?.key ?? "unknown", error: (err as Error).message };
  }
}
