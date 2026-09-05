import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  shulkerCall, shulkerData, getShulkerConfig, readShulkerConfig, pickField,
  assertShulkerAdmin, type ShulkerConfig,
} from "./shulker.server";
import { PLANS } from "./plans";
import type { ProvisionStep } from "./whm.functions";
import { strongPassword, notifyTelegram } from "./whm.server";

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

/** Admin-only: live connection test — lists services and tries the wallet balance. */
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
      return { ok: false as const, services: null as number | null, walletInr: null as number | null, latencyMs: 0, error: "Shulker reseller token is not set yet." };
    }
    const cfg: ShulkerConfig = {
      token,
      baseUrl: data.baseUrl?.trim() || saved?.baseUrl || "https://shulker.in/api/reseller-v1/",
      source: "database",
    };

    const started = Date.now();
    try {
      const res = await shulkerCall<any>("list_services", {}, cfg);
      const d = shulkerData(res);
      const list = Array.isArray(d) ? d : Array.isArray(d?.services) ? d.services : Array.isArray(d?.list) ? d.list : null;
      let walletInr: number | null = null;
      try {
        const w = await shulkerCall<any>("wallet_balance", {}, cfg);
        const wd = shulkerData(w);
        const bal = pickField(wd, ["balance", "wallet", "amount", "wallet_balance"]);
        if (bal) walletInr = Number(bal);
      } catch { /* optional */ }
      return {
        ok: true as const,
        services: list ? list.length : null,
        walletInr: Number.isFinite(walletInr) ? walletInr : null,
        latencyMs: Date.now() - started,
        error: null as string | null,
      };
    } catch (err) {
      return { ok: false as const, services: null, walletInr: null, latencyMs: Date.now() - started, error: (err as Error).message };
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

// ───────────────────────── Provisioning ─────────────────────────

export const SHULKER_TIERS = [
  { id: "eco", label: "Eco (VPS-E)" },
  { id: "std", label: "Standard (VPS-Std)" },
  { id: "perf", label: "Performance (VPS-Perf)" },
  { id: "pwr", label: "Power (VPS-Pwr)" },
] as const;

const ProvisionSchema = z.object({
  orderId: z.string().uuid(),
  tier: z.enum(["eco", "std", "perf", "pwr"]).default("std"),
  region: z.string().max(60).optional().or(z.literal("")),
  osImage: z.string().max(120).optional().or(z.literal("")),
  hostname: z.string().max(200).optional().or(z.literal("")),
  rootPassword: z.string().min(8).max(128).optional(),
});

/**
 * Admin-only: one-click VPS creation on Shulker, then activate the order.
 * Never throws for operational failures — returns a step timeline for the UI.
 */
export const shulkerProvisionOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ProvisionSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { assertCapability } = await import("@/lib/admin-roles");
    await assertCapability(supabase, userId, "operations");

    const steps: ProvisionStep[] = [];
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
    let rootPassword = data.rootPassword ?? "";

    try {
      const cfg = await track("config", "Reading Shulker connection", async () => {
        const c = await getShulkerConfig();
        if (!c) throw new Error("Shulker is not configured. Save the reseller token in Admin → WHM server → Shulker section.");
        return c;
      });

      await track("reach", "Contacting shulker.in", async () => {
        await shulkerCall("list_services", {}, cfg);
      });

      const order = await track("order", "Loading order & billing details", async () => {
        const { data: o } = await supabaseAdmin
          .from("orders").select("id, user_id, plan_id, status, billing, domain").eq("id", data.orderId).maybeSingle();
        if (!o) throw new Error("Order not found");
        if (o.status === "active") throw new Error("This order is already active.");
        return o;
      });

      const billing = (order.billing ?? {}) as Record<string, any>;
      const plan = PLANS.find((p) => p.id === order.plan_id);
      if (!plan) throw new Error("Plan unavailable");
      if (plan.category !== "vps") throw new Error("Shulker provisioning is only for VPS orders — use WHM automation for hosting.");

      const vpsCfg = (billing["vpsConfig"] ?? {}) as Record<string, any>;
      const vcpu = Number(plan.specs.vcpu ?? 2);
      const ramGb = Number(plan.specs.ramGb ?? 4);
      const diskGb = Number(plan.specs.storageGb ?? 50) + Number(vpsCfg["extraSpaceGb"] ?? 0);
      const hostname = (data.hostname || vpsCfg["hostname"] || order.domain || "").trim();
      if (!rootPassword) rootPassword = String(vpsCfg["rootPassword"] || "") || strongPassword(16);
      const osImage = (data.osImage || String(vpsCfg["os"] || "Ubuntu 24.04")).trim();
      const region = (data.region || String(vpsCfg["location"] || "")).trim();

      await track("validate", "Validating VPS parameters", async () => {
        if (!hostname || !/^[a-z0-9.-]+$/i.test(hostname)) throw new Error("A valid hostname is required to create the VPS.");
        if (!vcpu || !ramGb || !diskGb) throw new Error("Plan specs are incomplete (vCPU / RAM / disk).");
      });

      const created = await track("create", `Creating VPS (${data.tier} · ${vcpu}C/${ramGb}G/${diskGb}GB)`, async () => {
        const res = await shulkerCall<any>("create", {
          tier: data.tier,
          cpu_cores: vcpu,
          ram_gb: ramGb,
          ram_mb: ramGb * 1024,
          disk_gb: diskGb,
          hostname,
          os: osImage,
          root_password: rootPassword,
          region: region || undefined,
          alias: `#${order.id.slice(0, 8).toUpperCase()} ${billing["fullName"] ?? ""}`.trim(),
        }, cfg);
        return shulkerData(res);
      });

      serviceId = pickField(created, ["service_id", "id", "vmid", "vps_id"]);
      let ip = pickField(created, ["ip", "ipv4", "primary_ip", "main_ip"]);
      let returnedPassword = pickField(created, ["root_password", "password"]);

      // Some providers return only the service id — fetch details once.
      if (serviceId && (!ip || !returnedPassword)) {
        await track("details", "Fetching assigned IP & login details", async () => {
          const info = shulkerData(await shulkerCall<any>("service_info", { service_id: serviceId }, cfg));
          if (!ip) ip = pickField(info, ["ip", "ipv4", "primary_ip", "main_ip"]);
          if (!returnedPassword) returnedPassword = pickField(info, ["root_password", "password"]);
        });
      }
      if (!ip) ip = "Pending — check Shulker panel";
      const password = returnedPassword || rootPassword;

      await track("credentials", "Saving customer credentials", async () => {
        await supabaseAdmin.from("credentials").delete().eq("order_id", order.id);
        const { error } = await supabaseAdmin.from("credentials").insert({
          order_id: order.id,
          user_id: order.user_id,
          login_url: `ssh://${ip}:22`,
          username: "root",
          password,
          server_ip: ip,
          nameservers: [`${ip}:22`],
          control_panel: "SSH / Shulker VPS",
          notes: `Auto-provisioned on Shulker (${data.tier} tier). Root SSH access — change the password after first login. Service ID: ${serviceId || "n/a"}`,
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
            shulker: { serviceId, tier: data.tier, region: region || null, osImage, provisionedAt: new Date().toISOString() },
            payment: { ...payment, status: "verified", verifiedAt: new Date().toISOString(), verifiedBy: userId },
          },
        }).eq("id", order.id);
        if (error) throw new Error(error.message);
      });

      await track("notify", "Logging & notifying", async () => {
        await supabaseAdmin.from("audit_log").insert({
          order_id: order.id, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
          action: "shulker_vps_created", category: "credentials",
          details: { serviceId, tier: data.tier, vcpu, ramGb, diskGb, hostname, ip, message: "VPS auto-created via Shulker reseller API" },
        });
        await notifyTelegram(
          `⚡ <b>VPS AUTO-PROVISIONED (Shulker)</b>\n` +
          `🧾 Order <code>#${order.id.slice(0, 8).toUpperCase()}</code>\n` +
          `📦 ${plan.name} · tier ${data.tier}\n` +
          `🖥 ${vcpu} vCPU · ${ramGb} GB · ${diskGb} GB\n` +
          `🌐 IP <code>${ip}</code>\n🔑 root / <code>${password}</code>\n` +
          `🆔 Service <code>${serviceId || "n/a"}</code>\n✅ Status: ACTIVE`,
        );
      });

      // Auto-email the customer their SSH access (same template as manual approval).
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
              hostname: hostname || undefined,
              os: osImage,
              location: region || plan.specs.location || undefined,
              serverIp: ip,
              sshPort: "22",
              username: "root",
              password,
              panel: "SSH / Shulker VPS",
              loginUrl: `ssh://${ip}:22`,
              notes: "Root SSH access. Change the password immediately after first login.",
            },
          });
        } catch (e) {
          console.error("VPS credential email failed", e);
        }
      }

      return { ok: true as const, steps, serviceId, ip, username: "root", password, failedStep: null as string | null, error: null as string | null };
    } catch (err) {
      const failed = steps.find((s) => s.status === "failed");
      try {
        await supabaseAdmin.from("audit_log").insert({
          order_id: data.orderId, actor_id: userId, actor_email: (context as any).claims?.email ?? null,
          action: "shulker_provision_failed", category: "system",
          details: { failedStep: failed?.key ?? "unknown", reason: (err as Error).message, serviceId },
        });
      } catch { /* best effort */ }
      return {
        ok: false as const, steps, serviceId, ip: "", username: "", password: "",
        failedStep: failed?.key ?? "unknown", error: (err as Error).message,
      };
    }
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
