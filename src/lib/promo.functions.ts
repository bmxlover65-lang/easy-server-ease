import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertCapability } from "@/lib/admin-roles";
import { promoDiscount, promoLabel, promoRejection, type PromoCode } from "@/lib/promo";
import { z } from "zod";

const PromoSchema = z.object({
  code: z.string().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/, "Letters, numbers, - and _ only"),
  description: z.string().max(200).optional().or(z.literal("")),
  discount_type: z.enum(["percent", "flat"]),
  discount_value: z.number().int().min(1).max(100000),
  max_discount_inr: z.number().int().min(0).max(1000000).nullable().optional(),
  min_amount_inr: z.number().int().min(0).max(1000000).default(0),
  category: z.enum(["shared", "cloud", "vps"]).nullable().optional(),
  max_uses: z.number().int().min(1).max(100000).nullable().optional(),
  active: z.boolean().default(true),
  expires_at: z.string().max(40).nullable().optional(),
});

/** Customer-facing: check a code against an order amount. Never lists codes. */
export const validatePromo = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      code: z.string().min(1).max(40),
      amountInr: z.number().int().min(1).max(10_000_000),
      category: z.enum(["shared", "cloud", "vps"]).nullable().optional(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("promo_codes")
      .select("*")
      .ilike("code", data.code.trim())
      .maybeSingle();

    if (!row) return { ok: false as const, error: "That promo code doesn't exist." };
    const promo = row as unknown as PromoCode;
    const rejection = promoRejection(promo, { amountInr: data.amountInr, category: data.category ?? null });
    if (rejection) return { ok: false as const, error: rejection };

    return {
      ok: true as const,
      code: promo.code,
      label: promoLabel(promo),
      description: promo.description,
      discountInr: promoDiscount(promo, data.amountInr),
    };
  });

// ─────────── Admin CRUD ───────────

export const adminListPromos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertCapability(context.supabase, context.userId, "promos");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("promo_codes")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { promos: (data ?? []) as unknown as PromoCode[] };
  });

export const adminUpsertPromo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PromoSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCapability(context.supabase, context.userId, "promos");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload = {
      code: data.code.toUpperCase(),
      description: data.description || null,
      discount_type: data.discount_type,
      discount_value: data.discount_value,
      max_discount_inr: data.max_discount_inr ?? null,
      min_amount_inr: data.min_amount_inr,
      category: data.category ?? null,
      max_uses: data.max_uses ?? null,
      active: data.active,
      expires_at: data.expires_at ? new Date(data.expires_at).toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabaseAdmin.from("promo_codes").upsert(payload as never);
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: null,
      actor_id: context.userId,
      actor_email: (context as { claims?: { email?: string } }).claims?.email ?? null,
      action: "promo_code_saved",
      category: "admin",
      details: { code: payload.code, type: payload.discount_type, value: payload.discount_value },
    } as never);

    return { ok: true };
  });

export const adminDeletePromo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ code: z.string().min(1).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertCapability(context.supabase, context.userId, "promos");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("promo_codes").delete().eq("code", data.code);
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: null,
      actor_id: context.userId,
      actor_email: (context as { claims?: { email?: string } }).claims?.email ?? null,
      action: "promo_code_deleted",
      category: "admin",
      details: { code: data.code },
    } as never);

    return { ok: true };
  });
