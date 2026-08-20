// Shared plan catalog (mirrors DB seed). Keep in sync with the migration.
export type PlanCategory = "shared" | "cloud" | "vps";

export type PlanRegion = "IN" | "US" | "DE";

export type Plan = {
  id: string;
  category: PlanCategory;
  name: string;
  tagline: string;
  priceInr: number;
  region?: PlanRegion;
  cpu?: string;
  specs: {
    websites?: number | string;
    storageGb?: number;
    bandwidth?: string;
    panel?: string;
    vcpu?: number;
    ramGb?: number;
    ramType?: string;
    bandwidthTb?: number;
    location?: string;
  };
  features: string[];
  popular?: boolean;
};

export const REGIONS: { id: PlanRegion; label: string; flag: string }[] = [
  { id: "IN", label: "India", flag: "🇮🇳" },
  { id: "US", label: "USA", flag: "🇺🇸" },
  { id: "DE", label: "Germany", flag: "🇩🇪" },
];

export const CPU_TYPES: Record<PlanRegion, string[]> = {
  IN: ["AMD Ryzen 9 5950X / Equivalent"],
  US: ["AMD EPYC™ 9645", "Ampere Altra"],
  DE: ["Intel Xeon Gold 6150"],
};


export const PLANS: Plan[] = [
  { id: "shared-silver", category: "shared", name: "Silver cPanel", tagline: "Personal blog / portfolio", priceInr: 49,
    specs: { websites: 1, storageGb: 2, bandwidth: "50GB", panel: "cPanel" },
    features: ["1 Website","2GB SSD Storage","50GB Bandwidth","Free Lifetime SSL","Unlimited Emails","Unlimited Databases","Softaculous 400+ Apps","1-Click WordPress","DDoS Protection","99.9% Uptime"] },
  { id: "shared-gold", category: "shared", name: "Gold cPanel", tagline: "Small business sites", priceInr: 79, popular: true,
    specs: { websites: 2, storageGb: 5, bandwidth: "100GB", panel: "cPanel" },
    features: ["2 Websites","5GB SSD Storage","100GB Bandwidth","Free Lifetime SSL","Unlimited Emails","Unlimited Databases","Softaculous 400+ Apps","1-Click WordPress","DDoS Protection","Priority Support"] },
  { id: "shared-diamond", category: "shared", name: "Diamond cPanel", tagline: "Multi-site agencies", priceInr: 119,
    specs: { websites: 5, storageGb: 10, bandwidth: "200GB", panel: "cPanel" },
    features: ["5 Websites","10GB SSD Storage","200GB Bandwidth","Free Lifetime SSL","Unlimited Emails","Malware Scanner","Softaculous 400+ Apps","1-Click WordPress","DDoS Protection","Priority Support"] },
  { id: "shared-limitless", category: "shared", name: "Limitless cPanel", tagline: "Freelancers with many clients", priceInr: 149,
    specs: { websites: "Unlimited", storageGb: 20, bandwidth: "300GB", panel: "cPanel" },
    features: ["Unlimited Websites","20GB SSD Storage","300GB Bandwidth","Free Lifetime SSL","Malware Scanner","Imunify360 Security","Softaculous 400+ Apps","1-Click WordPress","DDoS Protection","Priority Support"] },
  { id: "cloud-nimbus", category: "cloud", name: "Nimbus Cloud", tagline: "Single high-performance site", priceInr: 149,
    specs: { websites: 1, storageGb: 10, bandwidth: "Unmetered", panel: "cPanel + LiteSpeed" },
    features: ["1 Website","10GB NVMe SSD","Unmetered Bandwidth","Free Lifetime SSL","Daily Backups","LiteSpeed Web Server","Imunify360 Security","Cloudflare Integration","99.99% Uptime","Free Migration"] },
  { id: "cloud-storm", category: "cloud", name: "Storm Cloud", tagline: "Growing brands, multiple sites", priceInr: 399, popular: true,
    specs: { websites: 5, storageGb: 25, bandwidth: "Unmetered", panel: "cPanel + LiteSpeed" },
    features: ["5 Websites","25GB NVMe SSD","Unmetered Bandwidth","Free Lifetime SSL","Daily Backups","LiteSpeed Web Server","Imunify360 Security","Cloudflare Integration","99.99% Uptime","24/7 Priority Support"] },
  { id: "cloud-titan", category: "cloud", name: "Titan Cloud", tagline: "Unlimited sites, agency-grade", priceInr: 699,
    specs: { websites: "Unlimited", storageGb: 100, bandwidth: "Unmetered", panel: "cPanel + LiteSpeed" },
    features: ["Unlimited Websites","100GB NVMe SSD","Unmetered Bandwidth","Free Lifetime SSL","Daily Backups","Staging Environment","LiteSpeed + LSCache","Imunify360 Security","99.99% Uptime","Dedicated Priority Support"] },
  { id: "vps-2c", category: "vps", name: "NVMe VPS 2C", tagline: "Starter cloud VPS", priceInr: 499,
    specs: { vcpu: 2, ramGb: 4, storageGb: 60, bandwidthTb: 3, location: "IN / SG / DE" },
    features: ["2 vCPU","4 GB DDR4 RAM","60 GB NVMe SSD","3 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","60-Second Deploy"] },
  { id: "vps-4c", category: "vps", name: "NVMe VPS 4C", tagline: "Growing production workloads", priceInr: 899,
    specs: { vcpu: 4, ramGb: 8, storageGb: 120, bandwidthTb: 5, location: "IN / SG / DE" },
    features: ["4 vCPU","8 GB DDR4 RAM","120 GB NVMe SSD","5 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },
  { id: "vps-6c", category: "vps", name: "NVMe VPS 6C", tagline: "High-RAM apps / game servers", priceInr: 1500, popular: true,
    specs: { vcpu: 6, ramGb: 32, storageGb: 500, bandwidthTb: 8, location: "IN / SG / DE" },
    features: ["6 vCPU","32 GB DDR4 RAM","500 GB NVMe SSD","8 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },
  { id: "vps-12c", category: "vps", name: "NVMe VPS 12C", tagline: "Enterprise / cluster workloads", priceInr: 2000,
    specs: { vcpu: 12, ramGb: 64, storageGb: 1000, bandwidthTb: 12, location: "IN / SG / DE" },
    features: ["12 vCPU","64 GB DDR4 RAM","1 TB NVMe SSD","12 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Priority Support"] },
];

export const getPlan = (id: string) => PLANS.find((p) => p.id === id);
export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
