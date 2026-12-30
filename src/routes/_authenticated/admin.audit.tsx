import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { adminAccountAudit } from "@/lib/admin.functions";
import { AdminShell, ShellButton } from "@/components/admin-shell";
import { RefreshCw, ScrollText } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/audit")({
  head: () => ({
    meta: [
      { title: "Audit log — HyperHost Admin" },
      { name: "description", content: "Every admin action on customer accounts: password resets, email changes and credential edits." },
      { property: "og:title", content: "Audit log — HyperHost Admin" },
      { property: "og:description", content: "Every admin action on customer accounts: password resets, email changes and credential edits." },
    ],
  }),
  component: AuditPage,
});

type Entry = { id: string; actor_email: string | null; action: string; category: string; details: any; created_at: string };

function AuditPage() {
  const fetchAudit = useServerFn(adminAccountAudit);
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setErr("");
    try {
      const r = await fetchAudit({ data: { limit: 100 } });
      setRows(r.entries as Entry[]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load the audit log");
      setRows([]);
    }
  }, [fetchAudit]);

  useEffect(() => { void load(); }, [load]);

  return (
    <AdminShell
      capability="audit"
      title="Audit log"
      subtitle="Admin actions on customer accounts, newest first"
      actions={<ShellButton onClick={load}><RefreshCw className="size-4" aria-hidden="true" /> Refresh</ShellButton>}
    >
      {err && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {rows === null && <p className="text-sm text-ink-mute">Loading…</p>}
      {rows && rows.length === 0 && !err && (
        <div className="rounded-2xl border border-dashed border-hairline bg-white p-10 text-center text-sm text-ink-mute">
          <ScrollText className="mx-auto mb-2 size-8 text-brand/30" aria-hidden="true" />
          No admin actions recorded yet.
        </div>
      )}

      {rows && rows.length > 0 && (
        <div className="scroll-x-hint overflow-x-auto rounded-2xl border border-hairline bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-surface-muted text-xs uppercase tracking-wide text-ink-mute">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {rows.map((e) => (
                <tr key={e.id} className="align-top hover:bg-surface-muted/40">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-mute">{new Date(e.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-brand-dark">{e.actor_email ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-dark">
                      {e.action.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-soft">
                    <code className="block max-w-[420px] truncate font-mono">{JSON.stringify(e.details ?? {})}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
