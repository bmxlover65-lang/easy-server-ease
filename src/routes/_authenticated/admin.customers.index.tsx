import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { adminListUsers } from "@/lib/orders.functions";
import { AdminShell, ShellButton } from "@/components/admin-shell";
import type { AdminUserRow } from "@/components/admin-user-access";
import { inr } from "@/lib/plans";
import { Search, RefreshCw, ChevronRight, Copy, Users } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/customers/")({
  head: () => ({
    meta: [
      { title: "Customers — HyperHost Admin" },
      { name: "description", content: "Search every HyperHost customer and open their account, orders and credentials." },
      { property: "og:title", content: "Customers — HyperHost Admin" },
      { property: "og:description", content: "Search every HyperHost customer and open their account, orders and credentials." },
    ],
  }),
  component: CustomersPage,
});

function CustomersPage() {
  const listUsers = useServerFn(adminListUsers);
  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setErr("");
    try {
      const r = await listUsers({});
      setUsers(r.users as AdminUserRow[]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load customers");
      setUsers([]);
    }
  }, [listUsers]);

  useEffect(() => { void supabase.auth.getUser().then(() => load()); }, [load]);

  const needle = q.trim().toLowerCase();
  const rows = (users ?? [])
    .filter((u) => !needle || u.email.toLowerCase().includes(needle) || u.fullName.toLowerCase().includes(needle) || u.id.includes(needle))
    .sort((a, b) => (b.stats.total - a.stats.total) || a.email.localeCompare(b.email));

  return (
    <AdminShell
      capability="customers"
      title="Customers"
      subtitle="Open any customer to manage only their account, orders and credentials"
      actions={<ShellButton onClick={load}><RefreshCw className="size-4" aria-hidden="true" /> Refresh</ShellButton>}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-mute" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search customers"
            placeholder="Search by name, email or user ID…"
            className="min-h-11 w-full rounded-xl border border-hairline bg-white pl-9 pr-3 text-sm outline-none focus:border-brand"
          />
        </div>
        <span className="rounded-lg bg-surface-muted px-3 py-2 text-xs font-bold text-ink-mute">
          {rows.length} of {users?.length ?? 0} customers
        </span>
      </div>

      {err && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {users === null && <p className="mt-6 text-sm text-ink-mute">Loading customers…</p>}

      {users !== null && rows.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-hairline bg-white p-10 text-center text-sm text-ink-mute">
          <Users className="mx-auto mb-2 size-8 text-brand/30" aria-hidden="true" />
          No customers match this search.
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((u) => (
          <div key={u.id} className="rounded-2xl border border-hairline bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-brand-dark">{u.fullName || u.email.split("@")[0]}</p>
                <p className="truncate text-xs text-ink-mute">{u.email}</p>
              </div>
              <button
                onClick={() => { navigator.clipboard.writeText(u.id); toast.success("User ID copied"); }}
                aria-label="Copy user ID"
                className="max-md:inline-grid max-md:size-10 max-md:shrink-0 max-md:place-items-center rounded-lg border border-hairline p-1.5 text-ink-mute hover:bg-surface-muted"
              >
                <Copy className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
              <Stat label="Orders" value={String(u.stats.total)} />
              <Stat label="Active" value={String(u.stats.active)} />
              <Stat label="Revenue" value={inr(u.stats.revenue)} />
            </div>

            <Link
              to="/admin/customers/$userId"
              params={{ userId: u.id }}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-dark px-3 text-sm font-bold text-white hover:bg-brand"
            >
              Open customer <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-muted px-2 py-1.5">
      <div className="text-[10px] uppercase tracking-wide text-ink-mute">{label}</div>
      <div className="truncate text-xs font-bold text-brand-dark">{value}</div>
    </div>
  );
}
