import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  shulkerCall, shulkerData, getShulkerConfig, readShulkerConfig,
  assertShulkerAdmin, type ShulkerConfig,
} from "./shulker.server";
import { AVAILABLE_PLANS } from "./plans";
import { strongPassword } from "./whm.server";

// ───────────────────────── Configuration ─────────────────────────

/** Admin-only: read the saved Shulker connection (token masked, never returned in full). */
export const shulkerGetConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertShulkerAdmin(context);
    const cfg = await getShulkerConfig();
    const envCfg = readShulkerConfig();
    return {
      baseUrl: cfg?.baseUrl ?? "https://shulker.in/api/reseller-v1/",
      tokenMask: cfg?.token ? `${cfg.token.slice(0, 4)}••••••••${cfg.token.slice(-4)}` : "",
      hasToken: Boolean(cfg?.token),
      source: cfg?.source ?? null,
      secretsFallback: Boolean(envCfg),
    };
  });

/** Admin-only: save the reseller token (+ optional custom base URL). Leave token blank to keep it. */
export const shulkerSaveConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      token: z.string().max(300).optional().or(z.literal("")),
      baseUrl: z.string().max(300).optional().or(z.literal("")),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertShulkerAdmin(context);
    const current = await getShulkerConfig();
    const token = data.token?.trim() ? data.token.trim() : current?.token;
    if (!token) throw new Error("A reseller token is required the first time you save.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("integration_settings").upsert({
      key: "shulker",
      value: { token, baseUrl: data.baseUrl?.trim() || "https://shulker.in/api/reseller-v1/" },
      updated_at: new Date().toISOString(),
      updated_by: context.userId,
    });
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: null, actor_id: context.userId, actor_email: (context as any).claims?.email ?? null,
      action: "shulker_config_saved", category: "admin",
      details: { baseUrl: data.baseUrl || "default", tokenChanged: Boolean(data.token?.trim()) },
    });
    return { ok: true };
  });

/** Admin-only: live connection test — services, regions and tier rates. */
export const shulkerTestConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().max(300).optional().or(z.literal("")), baseUrl: z.string().max(300).optional().or(z.literal("")) })
      .optional().default({}).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertShulkerAdmin(context);
    const saved = await getShulkerConfig();
    const token = data.token?.trim() || saved?.token;
    if (!token) {
      return { ok: false as const, services: null as number | null, regions: [] as string[], walletInr: null as number | null, latencyMs: 0, error: "Shulker reseller token is not set yet." };
    }
    const cfg: ShulkerConfig = {
      token,
      baseUrl: data.baseUrl?.trim() || saved?.baseUrl || "https://shulker.in/api/reseller-v1/",
      source: "database",
    };

    const started = Date.now();
    try {
      const d = shulkerData<any>(await shulkerCall("list_services", {}, cfg));
      const list = Array.isArray(d) ? d : Array.isArray(d?.services) ? d.services : [];
      let regions: string[] = [];
      try {
        const r = shulkerData<any>(await shulkerCall("list_regions", {}, cfg));
        regions = (r?.regions ?? []).filter((x: any) => x?.has_stock !== false).map((x: any) => String(x.location));
      } catch { /* optional */ }
      return {
        ok: true as const,
        services: list.length,
        regions,
        walletInr: null as number | null,
        latencyMs: Date.now() - started,
        error: null as string | null,
      };
    } catch (err) {
      return { ok: false as const, services: null, regions: [] as string[], walletInr: null, latencyMs: Date.now() - started, error: (err as Error).message };
    }
  });

/** Admin-only: is Shulker wired up, and can we reach it? */
export const shulkerHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertShulkerAdmin(context);
    const cfg = await getShulkerConfig();
    if (!cfg) return { configured: false, reachable: false, error: "Shulker reseller token not set" };
    try {
      await shulkerCall("list_services", {}, cfg);
      return { configured: true, reachable: true, error: null as string | null };
    } catch (err) {
      return { configured: true, reachable: false, error: (err as Error).message };
    }
  });

// ───────────────────────── Reseller rates, margin & fees ─────────────────────────

/** Admin-only: current margin / GST / gateway settings + live per-core rates from Shulker. */
export const shulkerGetPricing = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertShulkerAdmin(context);
    const { getResellerPricing, fetchTierRates, tierCost, DEFAULT_PRICING } = await import("./shulker-provision.server");
    const pricing = await getResellerPricing();
    let rates: Record<string, { ram_price_gb: number; cpu_price_core: number; disk_price_gb: number }> = {};
    let ratesError: string | null = null;
    try { rates = await fetchTierRates(); } catch (e) { ratesError = (e as Error).message; }

    // Live cost + profit for every VPS plan, on EVERY tier the reseller offers.
    // Rule: profit must never be below the configured minimum margin (₹500 by default).
    const tierIds = Object.keys(rates);
    const planCosts = AVAILABLE_PLANS.filter((p) => p.category === "vps").map((p) => {
      const sp = p.specs as Record<string, any>;
      const vcpu = Number(sp["vcpu"] ?? sp["cpu"] ?? 1);
      const ramGb = Number(sp["ramGb"] ?? sp["ram_gb"] ?? 1);
      const diskGb = Number(sp["storageGb"] ?? sp["storage_gb"] ?? 20);
      const planTier = String(sp["tier"] ?? pricing.defaultTier);

      const byTier = tierIds.map((t) => {
        const cost = tierCost(rates[t]!, vcpu, ramGb, diskGb);
        const profit = Math.round(p.priceInr - cost);
        return {
          tier: t,
          costInr: cost,
          profitInr: profit,
          ok: profit >= pricing.marginInr,
          // Cheapest price that still keeps the minimum margin, rounded up to ₹10.
          suggestedInr: Math.ceil((cost + pricing.marginInr) / 10) * 10,
        };
      });

      // Best tier we can actually build this plan on while keeping the margin
      // at the current selling price — richest hardware first.
      const order = ["pwr", "perf", "std", "eco"];
      const best = order.map((t) => byTier.find((b) => b.tier === t)).find((b) => b?.ok)?.tier ?? null;

      const active = byTier.find((b) => b.tier === planTier) ?? byTier.find((b) => b.tier === pricing.defaultTier) ?? null;

      return {
        id: p.id, name: p.name, vcpu, ramGb, diskGb,
        priceInr: p.priceInr,
        tier: planTier,
        costInr: active?.costInr ?? null,
        profitInr: active?.profitInr ?? null,
        suggestedInr: active?.suggestedInr ?? null,
        byTier,
        bestTier: best,
      };
    });

    return { pricing, defaults: DEFAULT_PRICING, rates, ratesError, planCosts, tierIds };

  });

/** Admin-only: save the reseller margin, GST and gateway fee. */
export const shulkerSavePricing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      marginInr: z.number().min(0).max(100000),
      gstInr: z.number().min(0).max(100000),
      gatewayInr: z.number().min(0).max(100000),
      defaultTier: z.enum(["eco", "std", "perf", "pwr"]),
      defaultRegion: z.string().max(60),
      defaultOs: z.string().max(60),
      autoProvisionOnApprove: z.boolean(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertShulkerAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("integration_settings").upsert({
      key: "reseller_pricing",
      value: data as any,
      updated_at: new Date().toISOString(),
      updated_by: context.userId,
    });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("audit_log").insert({
      order_id: null, actor_id: context.userId, actor_email: (context as any).claims?.email ?? null,
      action: "reseller_pricing_saved", category: "admin", details: data as any,
    });
    return { ok: true };
  });

// ───────────────────────── Provisioning ─────────────────────────

export const SHULKER_TIERS = [
  { id: "eco", label: "Eco (VPS-Eco)" },
  { id: "std", label: "Standard (VPS-Std)" },
  { id: "perf", label: "Performance (VPS-Perf)" },
  { id: "pwr", label: "Power (VPS-Pwr)" },
] as const;

const ProvisionSchema = z.object({
  orderId: z.string().uuid(),
  tier: z.enum(["eco", "std", "perf", "pwr"]).default("eco"),
  region: z.string().max(60).optional().or(z.literal("")),
  osImage: z.string().max(120).optional().or(z.literal("")),
  hostname: z.string().max(200).optional().or(z.literal("")),
  rootPassword: z.string().min(8).max(128).optional(),
});

/** Admin-only: one-click VPS creation on Shulker, then activate the order. */
export const shulkerProvisionOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ProvisionSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { assertCapability } = await import("@/lib/admin-roles");
    await assertCapability(supabase, userId, "operations");

    const { provisionOrderOnShulker } = await import("./shulker-provision.server");
    return provisionOrderOnShulker({
      orderId: data.orderId,
      actorId: userId,
      actorEmail: (context as any).claims?.email ?? null,
      tier: data.tier,
      region: data.region || undefined,
      osImage: data.osImage || undefined,
      hostname: data.hostname || undefined,
      rootPassword: data.rootPassword,
    });
  });

/** Admin-only: adopt a VPS that already exists on the reseller account into this order. */
export const shulkerAdoptOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      serviceId: z.string().max(60).optional().or(z.literal("")),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { assertCapability } = await import("@/lib/admin-roles");
    await assertCapability(supabase, userId, "operations");

    const { adoptExistingShulkerService } = await import("./shulker-provision.server");
    return adoptExistingShulkerService({
      orderId: data.orderId,
      serviceId: data.serviceId || undefined,
      actorId: userId,
      actorEmail: (context as any).claims?.email ?? null,
    });
  });


// ───────────────────────── VM lifecycle actions ─────────────────────────

/** Admin-only: start / stop / reboot / suspend / resume / password reset on a provisioned VPS. */
export const shulkerVmAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      action: z.enum(["start", "stop", "reboot", "suspend", "resume", "change_root_password"]),
      newPassword: z.string().min(8).max(128).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { assertCapability } = await import("@/lib/admin-roles");
    await assertCapability(supabase, userId, "operations");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin.from("orders").select("id, billing").eq("id", data.orderId).maybeSingle();
    const sh = ((order?.billing ?? {}) as any).shulker;
    const serviceId: string | undefined = sh?.serviceId;
    if (!serviceId) throw new Error("This order has no Shulker service attached — provision it first.");

    const params: Record<string, string | number> = { service_id: serviceId };
    if (data.action === "change_root_password") {
      params["root_password"] = data.newPassword ?? strongPassword(16);
    }
    await shulkerCall(data.action, params);

    if (data.action === "change_root_password") {
      const pw = String(params["root_password"]);
      await supabaseAdmin.from("credentials").update({ password: pw }).eq("order_id", data.orderId);
      await supabaseAdmin.from("audit_log").insert({
        order_id: data.orderId, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
        action: "shulker_password_rotated", category: "credentials",
        details: { serviceId, message: "VPS root password changed via Shulker API" },
      });
      return { ok: true, password: pw };
    }

    await supabaseAdmin.from("audit_log").insert({
      order_id: data.orderId, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
      action: `shulker_${data.action}`, category: "admin",
      details: { serviceId, message: `VPS ${data.action} via Shulker API` },
    });
    return { ok: true, password: null as string | null };
  });

/**
 * Admin-only: refresh the public IP for an order's VPS.
 * Tries the provider's attach_ip action, then reads `info`, and finally accepts a
 * manually supplied IP (used when the IP was attached from the Shulker panel).
 */
export const shulkerSyncIp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      manualIp: z.string().max(64).optional().or(z.literal("")),
      tryAttach: z.boolean().optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { assertCapability } = await import("@/lib/admin-roles");
    await assertCapability(supabase, userId, "operations");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin.from("orders").select("id, billing").eq("id", data.orderId).maybeSingle();
    const billing = (order?.billing ?? {}) as any;
    const serviceId: string | undefined = billing?.shulker?.serviceId;
    if (!serviceId) throw new Error("This order has no Shulker service attached yet.");

    const isPrivate = (v: string) => /^(10\.|172\.(1[6-9]|2\d|3[0-1])\.|192\.168\.)/.test(v);
    let ip = (data.manualIp || "").trim();
    let note: string | null = null;

    if (!ip && data.tryAttach !== false) {
      try {
        await shulkerCall("attach_ip", { service_id: serviceId });
        await new Promise((r) => setTimeout(r, 4000));
      } catch (e: any) {
        note = e?.message ? String(e.message).slice(0, 200) : "attach_ip not available";
      }
    }

    if (!ip) {
      const info = shulkerData<any>(await shulkerCall("info", { service_id: serviceId }));
      const list: any[] = Array.isArray(info?.ips) ? info.ips : [];
      const pub = list.map((x) => String(x?.ip || "")).find((v) => v && !isPrivate(v));
      ip = pub || String(info?.ip || "");
    }

    if (!ip) throw new Error("No IP available yet for this VPS.");

    // Make sure we hold a working root login for this VPS.
    const { data: cred } = await supabaseAdmin
      .from("credentials").select("id, password").eq("order_id", data.orderId).maybeSingle();

    let password = cred?.password ?? "";
    if (!password) {
      password = strongPassword(16);
      try {
        await shulkerCall("change_root_password", { service_id: serviceId, root_password: password });
      } catch (e: any) {
        password = "";
        note = [note, e?.message ? String(e.message).slice(0, 200) : "password reset unavailable"].filter(Boolean).join(" · ");
      }
    }

    const credPatch: Record<string, any> = {
      server_ip: ip,
      login_url: `ssh://root@${ip}:22`,
      nameservers: [`${ip}:22`],
      username: "root",
    };
    if (password) credPatch["password"] = password;

    if (cred?.id) {
      await supabaseAdmin.from("credentials").update(credPatch as any).eq("order_id", data.orderId);
    } else {
      const { data: ord } = await supabaseAdmin.from("orders").select("user_id").eq("id", data.orderId).maybeSingle();
      if (ord?.user_id) {
        await supabaseAdmin.from("credentials").insert({
          order_id: data.orderId, user_id: ord.user_id, control_panel: "Shulker VPS",
          notes: `Shulker service ${serviceId}`, ...credPatch,
        } as any);
      }
    }

    await supabaseAdmin.from("orders").update({
      billing: { ...billing, shulker: { ...(billing.shulker ?? {}), ip, ipUpdatedAt: new Date().toISOString() } },
    }).eq("id", data.orderId);

    await supabaseAdmin.from("audit_log").insert({
      order_id: data.orderId, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
      action: "shulker_ip_synced", category: "admin",
      details: { serviceId, ip, note, manual: Boolean(data.manualIp), passwordSet: Boolean(password) },
    });

    return {
      ok: true, ip, isPublic: !isPrivate(ip), note,
      serviceId, username: "root", password,
      sshCommand: `ssh root@${ip} -p 22`,
    };
  });
