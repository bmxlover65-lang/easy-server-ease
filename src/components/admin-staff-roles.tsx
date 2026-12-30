import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { adminGetUserRoles, adminSetUserRoles } from "@/lib/admin.functions";
import { useAdminAccess } from "@/lib/use-admin-access";
import {
  CAPABILITY_LABEL, ROLE_CAPABILITIES, ROLE_LABEL, STAFF_ROLES, capabilitiesFor, type StaffRole,
} from "@/lib/admin-roles";
import { ShieldCheck, Loader2, Check } from "lucide-react";
import { toast } from "sonner";

/**
 * Owner-only panel: grant or revoke staff roles for one account.
 * Roles decide which admin sections and server actions the person can use.
 */
export function StaffRolesPanel({ userId, email }: { userId: string; email: string }) {
  const me = useAdminAccess();
  const getRoles = useServerFn(adminGetUserRoles);
  const setRoles = useServerFn(adminSetUserRoles);

  const [roles, setLocalRoles] = useState<StaffRole[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const isOwner = me.roles.includes("admin");
  const isSelf = me.email === email;

  const load = useCallback(async () => {
    if (!isOwner) return;
    try {
      const r = await getRoles({ data: { userId } });
      setLocalRoles(r.roles.filter((x): x is StaffRole => (STAFF_ROLES as readonly string[]).includes(x)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load roles");
      setLocalRoles([]);
    }
  }, [getRoles, userId, isOwner]);

  useEffect(() => { void load(); }, [load]);

  if (me.loading || !isOwner) return null;

  function toggle(role: StaffRole) {
    setLocalRoles((cur) => {
      const list = cur ?? [];
      return list.includes(role) ? list.filter((r) => r !== role) : [...list, role];
    });
  }

  async function save() {
    if (!roles) return;
    setBusy(true); setErr("");
    try {
      await setRoles({ data: { userId, roles } });
      toast.success(roles.length ? `Roles updated for ${email}` : `All staff access removed for ${email}`);
    } catch (e) {
      const m = e instanceof Error ? e.message : "Could not save roles";
      setErr(m); toast.error(m);
    } finally { setBusy(false); }
  }

  const granted = capabilitiesFor(roles ?? []);

  return (
    <section className="rounded-2xl border border-hairline bg-white p-5">
      <header className="flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-xl bg-brand/10 text-brand-dark">
          <ShieldCheck className="size-4.5" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-sm font-extrabold text-brand-dark">Staff roles &amp; access</h3>
          <p className="text-xs text-ink-mute">Decide which admin sections this account can open.</p>
        </div>
      </header>

      {err && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">{err}</p>}

      {isSelf ? (
        <p className="mt-4 rounded-xl bg-surface-muted p-3 text-xs text-ink-mute">
          You can't change your own roles — ask another owner.
        </p>
      ) : roles === null ? (
        <p className="mt-4 text-xs text-ink-mute">Loading roles…</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {STAFF_ROLES.map((role) => {
              const on = roles.includes(role);
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(role)}
                  className={`rounded-xl border p-3 text-left transition ${
                    on ? "border-brand bg-brand/5" : "border-hairline bg-white hover:border-brand/40"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-brand-dark">{ROLE_LABEL[role]}</span>
                    {on && <Check className="size-4 text-brand" aria-hidden="true" />}
                  </span>
                  <span className="mt-1 block text-[11px] leading-relaxed text-ink-mute">
                    {ROLE_CAPABILITIES[role].map((c) => CAPABILITY_LABEL[c]).join(" · ")}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">Will unlock:</span>
            {granted.size === 0 && <span className="text-xs text-ink-mute">Customer account only (no admin access)</span>}
            {[...granted].map((c) => (
              <span key={c} className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold uppercase text-ink-soft">
                {CAPABILITY_LABEL[c]}
              </span>
            ))}
          </div>

          <button
            onClick={save}
            disabled={busy}
            className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-dark px-4 text-sm font-bold text-white hover:bg-brand disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="size-4" aria-hidden="true" />}
            Save roles
          </button>
        </>
      )}
    </section>
  );
}
