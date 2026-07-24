import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const LogSchema = z.object({
  orderId: z.string().uuid().nullable().optional(),
  action: z.string().min(1).max(80),
  category: z.enum(["credentials", "vps", "payment", "system", "admin"]),
  details: z.record(z.string(), z.any()).default({}),
});

/** Insert an audit entry. RLS allows entries by admins, or by the order owner for their own orders. */
export const logAuditEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => LogSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context as any;
    const email = claims?.email ?? null;
    const { error } = await supabase.from("audit_log").insert({
      order_id: data.orderId ?? null,
      actor_id: userId,
      actor_email: email,
      action: data.action,
      category: data.category,
      details: data.details ?? {},
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** List audit entries for an order (viewer must be admin or the order owner — enforced by RLS). */
export const listOrderAudit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid(), limit: z.number().int().min(1).max(200).default(50) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as any;
    const { data: rows, error } = await supabase
      .from("audit_log")
      .select("id, order_id, actor_id, actor_email, action, category, details, created_at")
      .eq("order_id", data.orderId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { entries: rows ?? [] };
  });
