import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type ReceiptVersion = {
  version: number;
  issuedAt: string;
  issuedBy: string | null;
  reason: string;
  /** Snapshot of the values the PDF was rendered from, so history stays truthful. */
  snapshot: {
    status: string;
    amount_inr: number;
    domain: string | null;
    cycle: string | null;
    txnRef: string | null;
    method: string | null;
    addressLines: string[];
  };
};

/** Owner or admin: full receipt version history for an order. */
export const listReceiptVersions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    // RLS on `orders` already limits this to the owner or an admin.
    const { data: order, error } = await context.supabase
      .from("orders").select("id, billing").eq("id", data.orderId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!order) throw new Error("Order not found");
    const versions = (((order.billing ?? {}) as any).receipts ?? []) as ReceiptVersion[];
    return { versions: [...versions].sort((a, b) => b.version - a.version) };
  });

/**
 * Owner or admin: stamp a new receipt version (used after a payment retry or
 * billing correction) so the customer can download, print or email a fresh PDF.
 */
export const regenerateReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      orderId: z.string().uuid(),
      reason: z.string().min(0).max(200).default(""),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: order, error } = await context.supabase
      .from("orders").select("id, status, amount_inr, domain, billing").eq("id", data.orderId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!order) throw new Error("Order not found");

    const billing = (order.billing ?? {}) as Record<string, any>;
    const existing = (billing["receipts"] ?? []) as ReceiptVersion[];
    const payment = (billing["payment"] ?? {}) as Record<string, any>;

    const entry: ReceiptVersion = {
      version: existing.length + 1,
      issuedAt: new Date().toISOString(),
      issuedBy: (context as any).claims?.email ?? null,
      reason: data.reason || (existing.length === 0 ? "Original issue" : "Regenerated"),
      snapshot: {
        status: order.status,
        amount_inr: order.amount_inr,
        domain: order.domain,
        cycle: billing["cycle"] ?? null,
        txnRef: payment["txnRef"] ?? null,
        method: payment["method"] ?? null,
        addressLines: [
          billing["fullName"], billing["company"], billing["street"],
          [billing["city"], billing["state"], billing["postalCode"]].filter(Boolean).join(", "),
          billing["country"],
        ].filter(Boolean) as string[],
      },
    };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: upErr } = await supabaseAdmin
      .from("orders")
      .update({ billing: { ...billing, receipts: [...existing, entry].slice(-30) } })
      .eq("id", order.id);
    if (upErr) throw new Error(upErr.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: order.id,
      actor_id: context.userId,
      actor_email: (context as any).claims?.email ?? null,
      action: "receipt_regenerated",
      category: "payment",
      details: { version: entry.version, reason: entry.reason, status: order.status },
    });

    return { version: entry, versions: [...existing, entry].sort((a, b) => b.version - a.version) };
  });
