import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { adminResetUserPassword, adminUpdateUserEmail } from "@/lib/admin.functions";
import { toast } from "sonner";
import { KeyRound, Mail, Eye, EyeOff, Loader2, CheckCircle2, Sparkles, Copy } from "lucide-react";

export type AdminUserRow = {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
  lastSignInAt: string | null;
  stats: { total: number; active: number; pending: number; review: number; revenue: number; last: string | null };
};

/** Admin-only controls for one customer's sign-in account: password reset and email change. */
export function UserAccessPanel({ user }: { user: AdminUserRow }) {
  const resetPw = useServerFn(adminResetUserPassword);
  const changeEmail = useServerFn(adminUpdateUserEmail);

  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [issued, setIssued] = useState<string | null>(null);
  const [email, setEmail] = useState(user.email);
  const [busy, setBusy] = useState<"pw" | "email" | null>(null);

  async function submitPassword(generate: boolean) {
    if (!generate && pw.trim().length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setBusy("pw");
    try {
      const r = await resetPw({ data: { userId: user.id, password: generate ? "" : pw.trim() } });
      setIssued(r.password);
      setPw("");
      setShow(true);
      toast.success("New login password set");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not reset the password");
    } finally { setBusy(null); }
  }

  async function submitEmail() {
    if (email.trim() === user.email) { toast.info("That is already the sign-in email"); return; }
    setBusy("email");
    try {
      await changeEmail({ data: { userId: user.id, email: email.trim() } });
      toast.success("Sign-in email updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the email");
    } finally { setBusy(null); }
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-hairline bg-white p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand">
          <KeyRound className="size-3.5" /> Reset login password
        </div>
        <p className="mt-1 text-xs text-ink-mute">
          Sets a new dashboard sign-in password for <strong>{user.email}</strong> immediately. Share it over WhatsApp or email.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <div className="relative min-w-[200px] flex-1">
            <input
              type={show ? "text" : "password"}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="w-full rounded-lg border border-hairline bg-white py-2 pl-3 pr-9 font-mono text-xs outline-none focus:border-brand"
            />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="max-md:right-0 max-md:p-3 absolute right-2 top-1/2 -translate-y-1/2 text-ink-mute hover:text-brand">
              {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </div>
          <button onClick={() => submitPassword(false)} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-2 text-xs font-bold text-white hover:bg-brand disabled:opacity-50">
            {busy === "pw" ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />} Set password
          </button>
          <button onClick={() => submitPassword(true)} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand/5 px-3 py-2 text-xs font-bold text-brand-dark hover:bg-brand/10 disabled:opacity-50">
            <Sparkles className="size-3.5" /> Generate
          </button>
        </div>

        {issued && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase text-green-800">New password — copy it now</div>
              <code className="block truncate font-mono text-sm font-bold text-green-900">{issued}</code>
            </div>
            <button onClick={() => { navigator.clipboard.writeText(issued); toast.success("Password copied"); }} className="max-md:min-h-10 inline-flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-green-700">
              <Copy className="size-3" /> Copy
            </button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-hairline bg-white p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand">
          <Mail className="size-3.5" /> Sign-in email
        </div>
        <p className="mt-1 text-xs text-ink-mute">Change the email this customer signs in with. It stays confirmed, so login keeps working right away.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Sign-in email"
            className="min-w-[200px] flex-1 rounded-lg border border-hairline bg-white px-3 py-2 text-xs outline-none focus:border-brand"
          />
          <button onClick={submitEmail} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-dark px-3 py-2 text-xs font-bold text-white hover:bg-brand disabled:opacity-50">
            {busy === "email" ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />} Save email
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-ink-mute">
          <div><span className="font-bold text-brand-dark">Joined</span><br />{new Date(user.createdAt).toLocaleDateString()}</div>
          <div><span className="font-bold text-brand-dark">Last sign-in</span><br />{user.lastSignInAt ? new Date(user.lastSignInAt).toLocaleString() : "Never"}</div>
        </div>
      </div>
    </div>
  );
}
