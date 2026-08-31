/** VPS-only order configuration: hostname, OS, location and paid add-ons. */

export type VpsLicense = "none" | "cpanel" | "cpanel_all" | "da" | "da_all";

export type VpsConfig = {
  hostname: string;
  rootPassword: string;
  location: string;
  os: string;
  extraIps: number;
  extraSpaceGb: number;
  license: VpsLicense;
  backup: boolean;
};

export const VPS_LOCATIONS = [
  "Delhi, India",
  "Mumbai, India",
  "Noida, India",
  "New York, USA",
  "Dallas, USA",
  "Frankfurt, Germany",
  "Singapore",
];

export const VPS_OS_OPTIONS = [
  "Ubuntu 24.04",
  "Ubuntu 22.04",
  "Ubuntu 20.04",
  "Debian 12",
  "Debian 11",
  "Fedora 42",
  "CentOS 9",
  "CentOS 8",
  "Rocky Linux 10",
  "Rocky Linux 9",
  "Rocky Linux 8",
  "AlmaLinux 9",
  "AlmaLinux 8",
  "Windows 2025",
  "Windows 2022",
  "Windows 2019",
];

export const VPS_LICENSES: { id: VpsLicense; label: string; priceInr: number }[] = [
  { id: "none",       label: "No Need",                priceInr: 0 },
  { id: "cpanel",     label: "cPanel",                 priceInr: 399 },
  { id: "cpanel_all", label: "All cPanel License",     priceInr: 799 },
  { id: "da",         label: "DirectAdmin",            priceInr: 199 },
  { id: "da_all",     label: "All DirectAdmin License", priceInr: 899 },
];

export const EXTRA_IP_INR = 150;          // per additional IP / month
export const EXTRA_SPACE_INR_PER_GB = 5;  // per GB NVMe / month
export const BACKUP_INR = 899;            // daily auto-backup / month
export const MAX_EXTRA_IPS = 200;
export const MAX_EXTRA_SPACE_GB = 1000;

export const DEFAULT_VPS_CONFIG: VpsConfig = {
  hostname: "",
  rootPassword: "",
  location: VPS_LOCATIONS[0],
  os: VPS_OS_OPTIONS[0],
  extraIps: 0,
  extraSpaceGb: 0,
  license: "none",
  backup: false,
};

export function licensePrice(id: VpsLicense) {
  return VPS_LICENSES.find((l) => l.id === id)?.priceInr ?? 0;
}
export function licenseLabel(id: VpsLicense) {
  return VPS_LICENSES.find((l) => l.id === id)?.label ?? "No Need";
}

/** Monthly rupee value of every selected add-on. */
export function vpsAddonsMonthly(cfg: VpsConfig) {
  const ips = Math.max(0, Math.min(MAX_EXTRA_IPS, cfg.extraIps)) * EXTRA_IP_INR;
  const space = Math.max(0, Math.min(MAX_EXTRA_SPACE_GB, cfg.extraSpaceGb)) * EXTRA_SPACE_INR_PER_GB;
  return ips + space + licensePrice(cfg.license) + (cfg.backup ? BACKUP_INR : 0);
}

/** Itemised add-on lines for order summaries / receipts. */
export function vpsAddonLines(cfg: VpsConfig): { label: string; priceInr: number }[] {
  return [
    { label: `Server Location: ${cfg.location}`, priceInr: 0 },
    { label: `OS: ${cfg.os}`, priceInr: 0 },
    { label: `Number of Extra IPs: ${cfg.extraIps}`, priceInr: cfg.extraIps * EXTRA_IP_INR },
    { label: `Extra Space: ${cfg.extraSpaceGb} GB`, priceInr: cfg.extraSpaceGb * EXTRA_SPACE_INR_PER_GB },
    { label: `License: ${licenseLabel(cfg.license)}`, priceInr: licensePrice(cfg.license) },
    { label: `Backup: ${cfg.backup ? "Daily Auto-backup" : "No"}`, priceInr: cfg.backup ? BACKUP_INR : 0 },
  ];
}

/** Valid hostname like n8hs59wp.myserver.com */
export function isValidHostname(h: string) {
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(h.trim());
}

export function suggestHostname() {
  const s = Math.random().toString(36).slice(2, 10);
  return `${s}.hyperhost.cloud`;
}
