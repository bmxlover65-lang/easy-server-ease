import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/**
 * Public receipt verification endpoint (scanned from the receipt QR code).
 * Returns only non-personal order status data — never billing contact details.
 * The order UUID itself acts as the unguessable lookup token.
 */
export const Route = createFileRoute("/api/public/verify/$orderId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const parsed = z.string().uuid().safeParse(params.orderId);
        if (!parsed.success) {
          return Response.json({ found: false, error: "Invalid receipt reference" }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: order } = await supabaseAdmin
          .from("orders")
          .select("id, plan_id, status, amount_inr, domain, created_at, activated_at, billing")
          .eq("id", parsed.data)
          .maybeSingle();

        if (!order) {
          return Response.json({ found: false, error: "No receipt matches this code" }, { status: 404 });
        }

        const billing = (order.billing ?? {}) as Record<string, any>;
        const payment = (billing["payment"] ?? {}) as Record<string, any>;
        const receipts = (billing["receipts"] ?? []) as { version: number; issuedAt: string }[];
        const latest = receipts.length ? receipts[receipts.length - 1] : null;

        return Response.json(
          {
            found: true,
            reference: order.id.slice(0, 8).toUpperCase(),
            planId: order.plan_id,
            status: order.status,
            amountInr: order.amount_inr,
            domain: order.domain,
            createdAt: order.created_at,
            activatedAt: order.activated_at,
            paymentStatus: payment["status"] ?? (order.status === "active" ? "verified" : "pending"),
            paymentMethod: payment["method"] ?? null,
            receiptVersion: latest?.version ?? 1,
            receiptIssuedAt: latest?.issuedAt ?? order.created_at,
            checkedAt: new Date().toISOString(),
          },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
