import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertCapability } from "@/lib/admin-roles";
import { z } from "zod";





// ─────────── Plans CRUD ───────────
const PlanSchema = z.object({
  id: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/i, "id must be alphanumeric/dash"),
  category: z.enum(["shared", "cloud", "vps"]),
  name: z.string().min(2).max(120),
  tagline: z.string().max(200).optional().or(z.literal("")),
  price_inr: z.number().int().min(1).max(10_00_000),
  specs: z.record(z.string(), z.any()).default({}),
  features: z.array(z.string().max(200)).default([]),
  popular: z.boolean().default(false),
  sort_order: z.number().int().min(0).max(9999).default(100),
});

export const adminListPlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertCapability(context.supabase, context.userId, "plans");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("plans").select("*").order("sort_order").order("price_inr");
    if (error) throw new Error(error.message);
    return { plans: data ?? [] };
  });

export const adminUpsertPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PlanSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCapability(context.supabase, context.userId, "plans");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("plans").upsert(data);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeletePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().min(1) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertCapability(context.supabase, context.userId, "plans");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("plans").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─────────── Site settings (payment QR, gateway config) ───────────
const SettingsSchema = z.object({
  key: z.string().min(1).max(80),
  value: z.record(z.string(), z.any()),
});

export const adminSaveSetting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SettingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCapability(context.supabase, context.userId, "gateway");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: data.key, value: data.value, updated_at: new Date().toISOString(), updated_by: context.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─────────── Account access: admin-managed login password ───────────

/** Randomly generated password used when the admin doesn't type one. */
function makeLoginPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const sym = "!@#$%*_-";
  const all = upper + lower + digits + sym;
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)]!;
  let out = pick(upper) + pick(lower) + pick(digits) + pick(sym);
  for (let i = out.length; i < 14; i++) out += pick(all);
  return out.split("").sort(() => Math.random() - 0.5).join("");
}

const ResetPasswordSchema = z.object({
  userId: z.string().uuid(),
  /** Leave empty to have the server generate a strong password. */
  password: z.string().min(8, "Password must be at least 8 characters").max(72).optional().or(z.literal("")),
});

/**
 * Admin sets a brand-new login password for a customer account.
 * Returns the plaintext once so the admin can hand it over — it is never stored.
 */
export const adminResetUserPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ResetPasswordSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCapability(context.supabase, context.userId, "accounts");
    if (data.userId === context.userId) {
      throw new Error("Use your own account settings to change your admin password.");
    }

    const password = data.password && data.password.length >= 8 ? data.password : makeLoginPassword();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: target } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    if (!target?.user) throw new Error("User not found");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password });
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("audit_log").insert({
      order_id: null,
      actor_id: context.userId,
      actor_email: (context as any).claims?.email ?? null,
      action: "user_login_password_reset",
      category: "admin",
      details: { target_user: data.userId, target_email: target.user.email, generated: !data.password },
    });

    return { ok: true, password, email: target.user.email ?? "" };
  });

/** Admin changes the sign-in email on a customer account (kept confirmed so login keeps working). */
export const adminUpdateUserEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ userId: z.string().uuid(), email: z.string().email().max(200) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertCapability(context.supabase, context.userId, "accounts");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      email: data.email,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("profiles").update({ email: data.email }).eq("id", data.userId);
    await supabaseAdmin.from("audit_log").insert({
      order_id: null,
      actor_id: context.userId,
      actor_email: (context as any).claims?.email ?? null,
      action: "user_email_changed",
      category: "admin",
      details: { target_user: data.userId, new_email: data.email },
    });

    return { ok: true };
  });

/** Recent admin account actions, newest first — shown in the admin console. */
export const adminAccountAudit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ limit: z.number().int().min(1).max(100).default(20) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertCapability(context.supabase, context.userId, "audit");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("audit_log")
      .select("id, actor_email, action, category, details, created_at")
      .eq("category", "admin")
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { entries: rows ?? [] };
  });

// ─────────── Staff roles (owner-only) ───────────

/** Only a full admin/owner may read or change who is staff. */
const RolesSchema = z.object({
  userId: z.string().uuid(),
  roles: z.array(z.enum(["admin", "support", "billing"])).max(3),
});

export const adminGetUserRoles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden: owner only");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", data.userId);
    if (error) throw new Error(error.message);
    return { roles: (rows ?? []).map((r: any) => r.role as string) };
  });

export const adminSetUserRoles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RolesSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Forbidden: owner only");
    if (data.userId === context.userId) throw new Error("You cannot change your own roles.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: delErr } = await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    if (delErr) throw new Error(delErr.message);
    if (data.roles.length) {
      const { error } = await supabaseAdmin
        .from("user_roles")
        .insert(data.roles.map((role) => ({ user_id: data.userId, role: role as any })));
      if (error) throw new Error(error.message);
    }

    await supabaseAdmin.from("audit_log").insert({
      order_id: null,
      actor_id: context.userId,
      actor_email: (context as any).claims?.email ?? null,
      action: "staff_roles_updated",
      category: "admin",
      details: { target_user: data.userId, roles: data.roles },
    });

    return { ok: true, roles: data.roles };
  });
