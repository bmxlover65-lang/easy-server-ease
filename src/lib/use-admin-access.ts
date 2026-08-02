import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { capabilitiesFor, isStaff, type Capability, type StaffRole } from "@/lib/admin-roles";

export type AdminAccess = {
  /** null while still checking */
  loading: boolean;
  email: string;
  roles: StaffRole[];
  staff: boolean;
  can: (cap: Capability) => boolean;
};

/**
 * Reads the signed-in user's staff roles from `user_roles` (RLS lets everyone
 * read their own rows) and exposes a capability checker for the admin UI.
 */
export function useAdminAccess(): AdminAccess {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [roles, setRoles] = useState<StaffRole[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!alive) return;
      setEmail(u.user?.email ?? "");
      if (!u.user) { setRoles([]); setLoading(false); return; }
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      if (!alive) return;
      setRoles(((data ?? []) as { role: string }[]).map((r) => r.role as StaffRole));
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  const caps = capabilitiesFor(roles);
  return {
    loading,
    email,
    roles,
    staff: isStaff(roles),
    can: (cap: Capability) => caps.has(cap),
  };
}
