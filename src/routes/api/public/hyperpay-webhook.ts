import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";

/**
 * HyperPay-branded payment status webhook.
 * External payment providers or reconciliation systems POST here with:
 *   header  x-hyperpay-signature: hex(hmac-sha256(body, HYPERPAY_WEBHOOK_SECRET))
 *   body    { orderId, status: "paid"|"failed"|"refunded", reference?, amount? }
 *
 * On a verified `paid` event we advance pending → payment_review (admin still
 * attaches credentials to move it to Active). Every event is written to audit_log.
 */
export const Route = createFileRoute("/api/public/hyperpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.HYPERPAY_WEBHOOK_SECRET;
        if (!secret) return new Response("Webhook secret not configured", { status: 500 });

        const signature = request.headers.get("x-hyperpay-signature") ?? "";
        const raw = await request.text();

        const expected = createHmac("sha256", secret).update(raw).digest("hex");
        const sigBuf = Buffer.from(signature, "utf8");
        const expBuf = Buffer.from(expected, "utf8");
        if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let parsed: z.infer<typeof PayloadSchema>;
        try {
          parsed = PayloadSchema.parse(JSON.parse(raw));
        } catch (e) {
          return new Response("Invalid payload", { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: order, error: fetchErr } = await supabaseAdmin
          .from("orders")
          .select("id, status, billing")
          .eq("id", parsed.orderId)
          .maybeSingle();
        if (fetchErr) return new Response(fetchErr.message, { status: 500 });
        if (!order) return new Response("Order not found", { status: 404 });

        let newStatus: string | null = null;
        if (parsed.status === "paid" && order.status !== "active") {
          newStatus = "payment_review";
        } else if (parsed.status === "refunded") {
          newStatus = "cancelled";
        }

        if (newStatus) {
          const billing = { ...(order.billing as any), payment: {
            ...(((order.billing as any)?.payment) ?? {}),
            method: "hyperpay",
            txnRef: parsed.reference ?? null,
            webhookAmount: parsed.amount ?? null,
            webhookStatus: parsed.status,
            webhookAt: new Date().toISOString(),
          } };
          const { error: upErr } = await supabaseAdmin
            .from("orders")
            .update({ status: newStatus, billing })
            .eq("id", order.id);
          if (upErr) return new Response(upErr.message, { status: 500 });
        }

        await supabaseAdmin.from("audit_log").insert({
          order_id: order.id,
          actor_id: null,
          actor_email: "hyperpay@webhook",
          action: `payment_${parsed.status}`,
          category: "payment",
          details: {
            reference: parsed.reference ?? null,
            amount: parsed.amount ?? null,
            previousStatus: order.status,
            newStatus: newStatus ?? order.status,
          },
        });

        return Response.json({ ok: true, orderId: order.id, status: newStatus ?? order.status });
      },
    },
  },
});

const PayloadSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(["paid", "failed", "refunded"]),
  reference: z.string().max(200).optional(),
  amount: z.number().nonnegative().optional(),
});
