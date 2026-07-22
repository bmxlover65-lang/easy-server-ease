// Client-side session duration control for "Remember me".
// Stores a hard expiry timestamp; enforced on auth page load.
import { supabase } from "@/integrations/supabase/client";

const KEY = "hh_session_expiry";

export type SessionDurationId = "session" | "1d" | "7d" | "30d";

export const SESSION_DURATIONS: Array<{
  id: SessionDurationId;
  label: string;
  hint: string;
  ms: number | null; // null = browser-session only
}> = [
  { id: "session", label: "This browser session", hint: "Signs out when you close the browser", ms: null },
  { id: "1d", label: "1 day", hint: "Auto sign-out after 24 hours", ms: 24 * 60 * 60 * 1000 },
  { id: "7d", label: "7 days", hint: "Recommended for personal devices", ms: 7 * 24 * 60 * 60 * 1000 },
  { id: "30d", label: "30 days", hint: "Longest — use only on trusted devices", ms: 30 * 24 * 60 * 60 * 1000 },
];

export function setSessionExpiry(id: SessionDurationId) {
  if (typeof window === "undefined") return;
  const d = SESSION_DURATIONS.find((x) => x.id === id) ?? SESSION_DURATIONS[2];
  if (d.ms === null) {
    // browser-session marker: expire when tab session ends
    localStorage.removeItem(KEY);
    sessionStorage.setItem(KEY, "active");
  } else {
    sessionStorage.removeItem(KEY);
    localStorage.setItem(KEY, String(Date.now() + d.ms));
  }
}

export async function enforceSessionExpiry(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const sessionMarker = sessionStorage.getItem(KEY);
  const hardExpiry = localStorage.getItem(KEY);

  // browser-session mode: if this tab has no marker, the browser was closed → sign out
  if (!sessionMarker && !hardExpiry) return false;

  if (hardExpiry) {
    const exp = Number(hardExpiry);
    if (!Number.isFinite(exp) || Date.now() > exp) {
      localStorage.removeItem(KEY);
      await supabase.auth.signOut();
      return true;
    }
  }
  return false;
}

export function clearSessionExpiry() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
}
