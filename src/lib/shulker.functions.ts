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

__MID__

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
