import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { assertCapability } from "@/lib/admin-roles";
import { notifyAdminTelegram } from "./telegram.server";
import {
  creditForUsdt, isBep20TxHash, rateFromSetting, MAX_TOPUP_USDT, MIN_TOPUP_USDT,
  PROOF_BUCKET, USDT_NETWORK, WALLET_SETTINGS_KEY,
} from "./wallet";

const TopupSchema = z.object({
  amountUsdt: z.number().min(MIN_TOPUP_USDT).max(MAX_TOPUP_USDT),
  txHash: z.string().trim().refine(isBep20TxHash, "Enter the transaction hash (TxID) of your payment, not a wallet address: 0x followed by 64 characters."),
  screenshotPath: z.string().min(10).max(300),
});

/** Customer reports a USDT payment with its screenshot. Credit is added only after admin approval. */
export const submitWalletTopup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => TopupSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    if (!data.screenshotPath.startsWith(`${userId}/`) || data.screenshotPath.includes("..")) {
      throw new Error("Upload your payment screenshot first.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: setting } = await supabaseAdmin
      .from("site_settings").select("value").eq("key", WALLET_SETTINGS_KEY).maybeSingle();
    const rate = rateFromSetting(setting?.value);
    const amountUsdt = Math.round(data.amountUsdt * 100) / 100;
    const amountInr = creditForUsdt(amountUsdt, rate);

    const { data: row, error } = await supabaseAdmin
      .from("wallet_topups")
      .insert({
        user_id: userId, amount_usdt: amountUsdt, rate_inr: rate, amount_inr: amountInr,
        network: USDT_NETWORK, tx_hash: data.txHash.trim(), screenshot_path: data.screenshotPath,
      })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("This transaction hash was already submitted.");
      throw new Error(error.message);
    }

    const email = (context as { claims?: { email?: string } }).claims?.email ?? "—";
    await notifyAdminTelegram(
      `🪙 <b>WALLET TOP-UP — verify now</b>\n` +
      `👤 ${email}\n` +
      `💵 <b>${amountUsdt} USDT</b> (${USDT_NETWORK}) → ₹${amountInr} @ ₹${rate}\n` +
      `🔖 <code>${data.txHash.trim()}</code>\n` +
      `👉 Open Admin → Wallet top-ups to approve.`,
    );
    return { id: row.id, amountInr, rate };
  });

/** Pays a pending order from the customer's wallet balance; the order moves straight to processing. */
export const payOrderWithWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: balance, error } = await supabaseAdmin.rpc("wallet_pay_order", { _user: userId, _order: data.orderId });
    if (error) throw new Error(error.message);

    const email = (context as { claims?: { email?: string } }).claims?.email ?? null;
    await supabaseAdmin.from("audit_log").insert({
      order_id: data.orderId, actor_id: userId, actor_email: email,
      action: "wallet_payment", category: "payment",
      details: { newStatus: "provisioning", balanceAfter: balance },
    });
    await notifyAdminTelegram(
      `💰 <b>ORDER PAID FROM WALLET</b>\n` +
      `🧾 <code>#${data.orderId.slice(0, 8).toUpperCase()}</code>\n` +
      `👤 ${email ?? "—"}\n` +
      `⚙️ Payment is already verified — set up the service.`,
    );
    return { ok: true, balance: Number(balance ?? 0) };
  });

export type AdminTopup = {
  id: string; userId: string; email: string; name: string;
  amountUsdt: number; rateInr: number; amountInr: number; network: string;
  txHash: string; status: string; adminNote: string | null;
  createdAt: string; reviewedAt: string | null; screenshotUrl: string | null;
};

export const adminListTopups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ status: z.enum(["pending", "approved", "rejected"]) }).parse(input))
  .handler(async ({ data, context }): Promise<AdminTopup[]> => {
    await assertCapability(context.supabase, context.userId, "operations");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("wallet_topups").select("*").eq("status", data.status)
      .order("created_at", { ascending: false }).order("id").limit(100);
    if (error) throw new Error(error.message);
    const list = rows ?? [];
    const ids = [...new Set(list.map((r) => r.user_id))];
    const profiles = new Map<string, { email: string | null; full_name: string | null }>();
    if (ids.length) {
      const { data: ps } = await supabaseAdmin.from("profiles").select("id, email, full_name").in("id", ids);
      for (const p of ps ?? []) profiles.set(p.id, p);
    }
    const out: AdminTopup[] = [];
    for (const r of list) {
      const { data: signed } = await supabaseAdmin.storage.from(PROOF_BUCKET).createSignedUrl(r.screenshot_path, 3600);
      const p = profiles.get(r.user_id);
      out.push({
        id: r.id, userId: r.user_id, email: p?.email ?? "—", name: p?.full_name ?? "",
        amountUsdt: Number(r.amount_usdt), rateInr: Number(r.rate_inr), amountInr: r.amount_inr, network: r.network,
        txHash: r.tx_hash, status: r.status, adminNote: r.admin_note,
        createdAt: r.created_at, reviewedAt: r.reviewed_at, screenshotUrl: signed?.signedUrl ?? null,
      });
    }
    return out;
  });

const ReviewSchema = z.object({
  topupId: z.string().uuid(),
  action: z.enum(["approve", "reject"]),
  amountInr: z.number().int().min(1).max(10_000_000).optional(),
  note: z.string().max(300).optional(),
});

/** Admin approves (credits the balance once) or rejects a top-up request. */
export const adminReviewTopup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ReviewSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    await assertCapability(context.supabase, userId, "operations");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const note = data.note?.trim() ?? "";

    let credited = 0;
    if (data.action === "approve") {
      if (!data.amountInr) throw new Error("Enter the rupee amount to credit.");
      const { data: amount, error } = await supabaseAdmin.rpc("wallet_approve_topup", {
        _topup: data.topupId, _admin: userId, _amount_inr: data.amountInr, _note: note,
      });
      if (error) throw new Error(error.message);
      credited = Number(amount ?? 0);
    } else {
      const { data: updated, error } = await supabaseAdmin
        .from("wallet_topups")
        .update({ status: "rejected", admin_note: note, reviewed_by: userId, reviewed_at: new Date().toISOString() })
        .eq("id", data.topupId).eq("status", "pending").select("id");
      if (error) throw new Error(error.message);
      if (!updated?.length) throw new Error("This top-up was already reviewed");
    }

    await supabaseAdmin.from("audit_log").insert({
      actor_id: userId, actor_email: (context as { claims?: { email?: string } }).claims?.email ?? null,
      action: data.action === "approve" ? "wallet_topup_approved" : "wallet_topup_rejected", category: "payment",
      details: { topupId: data.topupId, creditedInr: credited, note },
    });
    return { ok: true, credited };
  });
