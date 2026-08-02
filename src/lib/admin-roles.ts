/**
 * Staff role model for the HyperHost admin console.
 *
 * `admin` is the owner tier (everything). `support` handles customers and
 * servers but never touches money settings. `billing` handles money, plans and
 * the audit trail but never sees login credentials.
 *
 * The same map is used on the client (to hide UI) and inside server functions
 * (to actually enforce access) — the UI check is cosmetic, the server one is law.
 */

export const STAFF_ROLES = ["admin", "support", "billing"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export type Capability =
  | "operations"   // orders queue: approve / reject payments
  | "customers"    // customer directory + per-customer pages
  | "credentials"  // see & edit login URL / username / password / IP
  | "accounts"     // reset a customer's password, change their sign-in email
  | "plans"        // plan catalog CRUD
  | "promos"       // promo / discount code manager
  | "gateway"      // UPI / QR payment gateway settings
  | "whm"          // WHM server config + provisioning
  | "audit"        // audit log
  | "insights"     // analytics
  | "planRules"    // recommendation engine rules
  | "whatsapp";    // WhatsApp message templates

const ALL: Capability[] = [
  "operations", "customers", "credentials", "accounts", "plans", "promos",
  "gateway", "whm", "audit", "insights", "planRules", "whatsapp",
];

export const ROLE_CAPABILITIES: Record<StaffRole, Capability[]> = {
  admin: ALL,
  support: ["operations", "customers", "credentials", "whm", "whatsapp", "insights", "planRules"],
  billing: ["operations", "customers", "plans", "promos", "gateway", "audit", "insights"],
};


export const ROLE_LABEL: Record<StaffRole, string> = {
  admin: "Owner / Admin",
  support: "Support staff",
  billing: "Billing staff",
};

export const CAPABILITY_LABEL: Record<Capability, string> = {
  operations: "Operations",
  customers: "Customers",
  credentials: "Credentials",
  accounts: "Account access",
  plans: "Plan catalog",
  promos: "Promo codes",
  gateway: "Payment gateway",
  whm: "WHM server",
  audit: "Audit log",
  insights: "Insights",
  planRules: "Plan rules",
  whatsapp: "WhatsApp",
};

/** Union of everything the given roles are allowed to do. */
export function capabilitiesFor(roles: readonly string[]): Set<Capability> {
  const out = new Set<Capability>();
  for (const r of roles) {
    const caps = ROLE_CAPABILITIES[r as StaffRole];
    if (caps) caps.forEach((c) => out.add(c));
  }
  return out;
}

export function hasCapability(roles: readonly string[], cap: Capability): boolean {
  return capabilitiesFor(roles).has(cap);
}

/** True when the account may open the admin console at all. */
export function isStaff(roles: readonly string[]): boolean {
  return roles.some((r) => (STAFF_ROLES as readonly string[]).includes(r));
}

/**
 * Server-side capability gate used inside server-function handlers.
 * Roles are resolved through the security-definer `has_role` function so the
 * check can't be spoofed from the client.
 */
export async function assertCapability(supabase: any, userId: string, cap: Capability) {
  const roles: string[] = [];
  for (const role of STAFF_ROLES) {
    const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: role });
    if (data) roles.push(role);
  }
  if (!capabilitiesFor(roles).has(cap)) {
    throw new Error(`Forbidden: your role does not allow "${CAPABILITY_LABEL[cap]}"`);
  }
}
