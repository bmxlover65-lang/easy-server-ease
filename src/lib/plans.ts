// Shared plan catalog (mirrors DB seed). Keep in sync with the migration.
export type PlanCategory = "shared" | "cloud" | "vps";

export type PlanRegion = "IN" | "US" | "DE";

export type Plan = {
  id: string;
  category: PlanCategory;
  name: string;
  tagline: string;
  priceInr: number;
  /** Historical plans stay readable but cannot be purchased again. */
  retired?: boolean;
  region?: PlanRegion;
  cpu?: string;
  specs: {
    productLine?: "nvme" | "ssd" | "windows-rdp";
    websites?: number | string;
    storageGb?: number;
    bandwidth?: string;
    panel?: string;
    vcpu?: number;
    ramGb?: number;
    ramType?: string;
    bandwidthTb?: number;
    location?: string;
    network?: string;
    /** Wholesale/base cost per month — used to show profit margin in admin. */
    costInr?: number;
    /** Reseller hardware tier this plan is built on (eco / std / perf / pwr). */
    tier?: "eco" | "std" | "perf" | "pwr";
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
  { id: "shared-gold", category: "shared", name: "Gold cPanel", tagline: "Small business sites", priceInr: 100, popular: true,
    specs: { websites: 2, storageGb: 5, bandwidth: "100GB", panel: "cPanel" },
    features: ["2 Websites","5GB SSD Storage","100GB Bandwidth","Free Lifetime SSL","Unlimited Emails","Unlimited Databases","Softaculous 400+ Apps","1-Click WordPress","DDoS Protection","Priority Support"] },
  { id: "shared-diamond", category: "shared", name: "Diamond cPanel", tagline: "Multi-site agencies", priceInr: 150,
    specs: { websites: 5, storageGb: 10, bandwidth: "200GB", panel: "cPanel" },
    features: ["5 Websites","10GB SSD Storage","200GB Bandwidth","Free Lifetime SSL","Unlimited Emails","Malware Scanner","Softaculous 400+ Apps","1-Click WordPress","DDoS Protection","Priority Support"] },
  { id: "shared-limitless", category: "shared", retired: true, name: "Limitless cPanel", tagline: "Freelancers with many clients", priceInr: 149,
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
  { id: "vps-2c", category: "vps", retired: true, name: "NVMe VPS 2C", tagline: "Starter cloud VPS", priceInr: 1060,
    specs: { vcpu: 2, ramGb: 4, storageGb: 60, bandwidthTb: 3, location: "IN / SG / DE", costInr: 152, tier: "eco"},
    features: ["2 vCPU","4 GB DDR4 RAM","60 GB NVMe SSD","3 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","60-Second Deploy"] },
  { id: "vps-4c", category: "vps", retired: true, name: "NVMe VPS 4C", tagline: "Growing production workloads", priceInr: 1520,
    specs: { vcpu: 4, ramGb: 8, storageGb: 120, bandwidthTb: 5, location: "IN / SG / DE", costInr: 303, tier: "eco"},
    features: ["4 vCPU","8 GB DDR4 RAM","120 GB NVMe SSD","5 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },
  { id: "vps-6c", category: "vps", retired: true, name: "NVMe VPS 6C", tagline: "High-RAM apps / game servers", priceInr: 3720, popular: true,
    specs: { vcpu: 6, ramGb: 32, storageGb: 500, bandwidthTb: 8, location: "IN / SG / DE", costInr: 1058, tier: "eco"},
    features: ["6 vCPU","32 GB DDR4 RAM","500 GB NVMe SSD","8 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },
  { id: "vps-12c", category: "vps", retired: true, name: "NVMe VPS 12C", tagline: "Enterprise / cluster workloads", priceInr: 6830,
    specs: { vcpu: 12, ramGb: 64, storageGb: 1000, bandwidthTb: 12, location: "IN / SG / DE", costInr: 2116, tier: "eco"},
    features: ["12 vCPU","64 GB DDR4 RAM","1 TB NVMe SSD","12 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Priority Support"] },

  // ── India · AMD Ryzen 9 5950X ─────────────────────────────
  { id: "in-vps-08gb", category: "vps", retired: true, name: "INDIA-VPS-08GB", tagline: "Starter Ryzen VPS in India", priceInr: 1410,
    region: "IN", cpu: "AMD Ryzen 9 5950X / Equivalent",
    specs: { vcpu: 3, ramGb: 8, ramType: "DDR4 ECC", storageGb: 50, bandwidthTb: 4, location: "India", costInr: 269, tier: "eco"},
    features: ["3 vCore Ryzen 9","8 GB DDR4 ECC RAM","50 GB NVMe SSD","4 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","60-Second Deploy"] },
  { id: "in-vps-16gb", category: "vps", retired: true, name: "INDIA-VPS-16GB", tagline: "Production apps & game servers", priceInr: 2100,
    region: "IN", cpu: "AMD Ryzen 9 5950X / Equivalent", popular: true,
    specs: { vcpu: 4, ramGb: 16, ramType: "DDR4 ECC", storageGb: 100, bandwidthTb: 6, location: "India", costInr: 506, tier: "eco"},
    features: ["4 vCore Ryzen 9","16 GB DDR4 ECC RAM","100 GB NVMe SSD","6 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },
  { id: "in-vps-24gb", category: "vps", retired: true, name: "INDIA-VPS-24GB", tagline: "Heavy workloads, low latency IN", priceInr: 2790,
    region: "IN", cpu: "AMD Ryzen 9 5950X / Equivalent",
    specs: { vcpu: 5, ramGb: 24, ramType: "DDR4 ECC", storageGb: 150, bandwidthTb: 8, location: "India", costInr: 743, tier: "eco"},
    features: ["5 vCores Ryzen 9","24 GB DDR4 ECC RAM","150 GB NVMe SSD","8 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Priority Support"] },

  // ── Germany · Intel Xeon Gold 6150 ────────────────────────
  { id: "de-xeon-vps-06gb", category: "vps", retired: true, name: "XEON-DE-VPS-06GB", tagline: "Budget EU VPS", priceInr: 1140,
    region: "DE", cpu: "Intel Xeon Gold 6150",
    specs: { vcpu: 1, ramGb: 6, ramType: "DDR4 ECC", storageGb: 40, bandwidthTb: 5, location: "Germany", costInr: 182, tier: "eco"},
    features: ["1 vCore Xeon Gold","6 GB DDR4 ECC RAM","40 GB NVMe SSD","5 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","EU Datacenter"] },
  { id: "de-xeon-vps-08gb", category: "vps", retired: true, name: "XEON-DE-VPS-08GB", tagline: "Balanced EU VPS", priceInr: 1350,
    region: "DE", cpu: "Intel Xeon Gold 6150", popular: true,
    specs: { vcpu: 2, ramGb: 8, ramType: "DDR4 ECC", storageGb: 50, bandwidthTb: 6, location: "Germany", costInr: 253, tier: "eco"},
    features: ["2 vCore Xeon Gold","8 GB DDR4 ECC RAM","50 GB NVMe SSD","6 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","EU Datacenter"] },
  { id: "de-xeon-vps-12gb", category: "vps", retired: true, name: "XEON-DE-VPS-12GB", tagline: "DDR5 powered EU VPS", priceInr: 1800,
    region: "DE", cpu: "Intel Xeon Gold 6150",
    specs: { vcpu: 4, ramGb: 12, ramType: "DDR5 ECC", storageGb: 100, bandwidthTb: 8, location: "Germany", costInr: 402, tier: "eco"},
    features: ["4 vCores Xeon Gold","12 GB DDR5 ECC RAM","100 GB NVMe SSD","8 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },

  // ── USA · AMD EPYC 9645 ───────────────────────────────────
  { id: "us-amd-vps-08gb", category: "vps", retired: true, name: "AMD-USA-VPS-08GB", tagline: "EPYC power in the US", priceInr: 1630,
    region: "US", cpu: "AMD EPYC™ 9645",
    specs: { vcpu: 4, ramGb: 8, ramType: "DDR5 ECC", storageGb: 256, bandwidthTb: 10, location: "USA", costInr: 339, tier: "eco"},
    features: ["4 Cores EPYC 9645","8 GB DDR5 ECC RAM","256 GB NVMe SSD","10 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","US Datacenter"] },
  { id: "us-amd-vps-16gb", category: "vps", retired: true, name: "AMD-USA-VPS-16GB", tagline: "Scaling production stacks", priceInr: 2660,
    region: "US", cpu: "AMD EPYC™ 9645", popular: true,
    specs: { vcpu: 8, ramGb: 16, ramType: "DDR5 ECC", storageGb: 512, bandwidthTb: 15, location: "USA", costInr: 677, tier: "eco"},
    features: ["8 Cores EPYC 9645","16 GB DDR5 ECC RAM","512 GB NVMe SSD","15 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },
  { id: "us-amd-vps-32gb", category: "vps", retired: true, name: "AMD-USA-VPS-32GB", tagline: "Enterprise EPYC node", priceInr: 4480,
    region: "US", cpu: "AMD EPYC™ 9645",
    specs: { vcpu: 12, ramGb: 32, ramType: "DDR5 ECC", storageGb: 1024, bandwidthTb: 20, location: "USA", costInr: 1290, tier: "eco"},
    features: ["12 Cores EPYC 9645","32 GB DDR5 ECC RAM","1024 GB NVMe SSD","20 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Dedicated Priority Support"] },

  // ── USA · Ampere Altra (ARM) ──────────────────────────────
  { id: "us-arm-vps-08gb", category: "vps", retired: true, name: "ARM-USA-VPS-08GB", tagline: "ARM efficiency, more cores", priceInr: 1750,
    region: "US", cpu: "Ampere Altra",
    specs: { vcpu: 6, ramGb: 8, ramType: "DDR4 ECC", storageGb: 256, bandwidthTb: 10, location: "USA", costInr: 371, tier: "eco"},
    features: ["6 vCore Ampere Altra","8 GB DDR4 ECC RAM","256 GB NVMe SSD","10 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","ARM64 Optimised"] },
  { id: "us-arm-vps-16gb", category: "vps", retired: true, name: "ARM-USA-VPS-16GB", tagline: "High-core ARM workloads", priceInr: 2770,
    region: "US", cpu: "Ampere Altra", popular: true,
    specs: { vcpu: 10, ramGb: 16, ramType: "DDR4 ECC", storageGb: 512, bandwidthTb: 15, location: "USA", costInr: 709, tier: "eco"},
    features: ["10 vCore Ampere Altra","16 GB DDR4 ECC RAM","512 GB NVMe SSD","15 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","ARM64 Optimised"] },
  { id: "us-arm-vps-24gb", category: "vps", retired: true, name: "ARM-USA-VPS-24GB", tagline: "Max ARM density", priceInr: 3680,
    region: "US", cpu: "Ampere Altra",
    specs: { vcpu: 12, ramGb: 24, ramType: "DDR4 ECC", storageGb: 768, bandwidthTb: 20, location: "USA", costInr: 1016, tier: "eco"},
    features: ["12 vCores Ampere Altra","24 GB DDR4 ECC RAM","768 GB NVMe SSD","20 TB Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Priority Support"] },

  // ── NVMe Cloud VPS line-up (unlimited bandwidth) ──────────
  { id: "nvme-vps-4gb", category: "vps", retired: true, name: "4 GB VPS", tagline: "Entry NVMe cloud VPS", priceInr: 1020,
    specs: { vcpu: 2, ramGb: 4, ramType: "DDR4 ECC", storageGb: 10, bandwidth: "Unlimited", location: "IN / SG / DE", costInr: 139, tier: "eco"},
    features: ["2 vCPU","4 GB RAM","10 GB NVMe","Unlimited Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","60-Second Deploy"] },
  { id: "nvme-vps-8gb", category: "vps", retired: true, name: "8 GB VPS", tagline: "Most popular NVMe VPS", priceInr: 1470, popular: true,
    specs: { vcpu: 4, ramGb: 8, ramType: "DDR4 ECC", storageGb: 50, bandwidth: "Unlimited", location: "IN / SG / DE", costInr: 285, tier: "eco"},
    features: ["4 vCPU","8 GB RAM","50 GB NVMe","Unlimited Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },
  { id: "nvme-vps-16gb", category: "vps", retired: true, name: "16 GB VPS", tagline: "Production workloads", priceInr: 2180,
    specs: { vcpu: 6, ramGb: 16, ramType: "DDR4 ECC", storageGb: 60, bandwidth: "Unlimited", location: "IN / SG / DE", costInr: 528, tier: "eco"},
    features: ["6 vCPU","16 GB RAM","60 GB NVMe","Unlimited Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Snapshot Backups"] },
  { id: "nvme-vps-24gb", category: "vps", retired: true, name: "24 GB VPS", tagline: "High-RAM applications", priceInr: 2910,
    specs: { vcpu: 8, ramGb: 24, ramType: "DDR4 ECC", storageGb: 80, bandwidth: "Unlimited", location: "IN / SG / DE", costInr: 773, tier: "eco"},
    features: ["8 vCPU","24 GB RAM","80 GB NVMe","Unlimited Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Priority Support"] },
  { id: "nvme-vps-32gb", category: "vps", retired: true, name: "32 GB VPS", tagline: "Game servers & clusters", priceInr: 3630,
    specs: { vcpu: 10, ramGb: 32, ramType: "DDR4 ECC", storageGb: 100, bandwidth: "Unlimited", location: "IN / SG / DE", costInr: 1018, tier: "eco"},
    features: ["10 vCPU","32 GB RAM","100 GB NVMe","Unlimited Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Priority Support"] },
  { id: "nvme-vps-48gb", category: "vps", retired: true, name: "64 GB VPS", tagline: "Heavy multi-app hosting", priceInr: 6510,
    specs: { vcpu: 12, ramGb: 64, ramType: "DDR4 ECC", storageGb: 600, bandwidth: "Unlimited", location: "IN / SG / DE", costInr: 2012, tier: "eco"},
    features: ["12 vCPU","64 GB RAM","600 GB NVMe","Unlimited Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Priority Support"] },
  { id: "nvme-vps-64gb", category: "vps", retired: true, name: "64 GB VPS", tagline: "Enterprise grade node", priceInr: 6350,
    specs: { vcpu: 14, ramGb: 64, ramType: "DDR4 ECC", storageGb: 250, bandwidth: "Unlimited", location: "IN / SG / DE", costInr: 1953, tier: "eco"},
    features: ["14 vCPU","64 GB RAM","250 GB NVMe","Unlimited Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Dedicated Priority Support"] },
  { id: "nvme-vps-96gb", category: "vps", retired: true, name: "96 GB VPS", tagline: "Maximum performance tier", priceInr: 8870,
    specs: { vcpu: 16, ramGb: 96, ramType: "DDR4 ECC", storageGb: 300, bandwidth: "Unlimited", location: "IN / SG / DE", costInr: 2830, tier: "eco"},
    features: ["16 vCPU","96 GB RAM","300 GB NVMe","Unlimited Bandwidth","Full root / SSH","1 Gbps Port","KVM Virtualization","DDoS Protection","Dedicated Priority Support"] },

  // ---- AMD Ryzen NVMe line-up (cost + ₹500 margin) ----
  { id: "amd-1", category: "vps", retired: true, name: "AMD-1", tagline: "Basic — 2 Core @ 3.1 GHz", priceInr: 1060,
    cpu: "AMD Ryzen @ 3.1 GHz",
    specs: { vcpu: 2, ramGb: 4, ramType: "DDR4", storageGb: 50, bandwidth: "Unlimited", network: "1 Gbps", location: "IN / SG / DE", costInr: 149, tier: "eco"},
    features: ["2 Core @ 3.1 GHz","4 GB RAM","50 GB NVMe","Unlimited Bandwidth","1 Gbps Network","Full Root Access","KVM Virtualization","Free SSL Certificate","DDoS Protection","24/7 Support","Instant Provisioning"] },
  { id: "amd-2", category: "vps", retired: true, name: "AMD-2", tagline: "Popular — 4 Core @ 3.1 GHz", priceInr: 1510, popular: true,
    cpu: "AMD Ryzen @ 3.1 GHz",
    specs: { vcpu: 4, ramGb: 8, ramType: "DDR4", storageGb: 100, bandwidth: "Unlimited", network: "1 Gbps", location: "IN / SG / DE", costInr: 298, tier: "eco"},
    features: ["4 Core @ 3.1 GHz","8 GB RAM","100 GB NVMe","Unlimited Bandwidth","1 Gbps Network","Full Root Access","KVM Virtualization","Free SSL Certificate","DDoS Protection","24/7 Support","Instant Provisioning"] },
  { id: "amd-3", category: "vps", retired: true, name: "AMD-3", tagline: "Power — 8 Core @ 3.1 GHz", priceInr: 2410,
    cpu: "AMD Ryzen @ 3.1 GHz",
    specs: { vcpu: 8, ramGb: 16, ramType: "DDR4", storageGb: 200, bandwidth: "Unlimited", network: "1 Gbps", location: "IN / SG / DE", costInr: 596, tier: "eco"},
    features: ["8 Core @ 3.1 GHz","16 GB RAM","200 GB NVMe","Unlimited Bandwidth","1 Gbps Network","Full Root Access","KVM Virtualization","Free SSL Certificate","DDoS Protection","24/7 Support","Instant Provisioning"] },
  // Current NVMe offers. Prices cover the last verified Power-tier cost + INR 500.
  { id: "nvme-offer-1", category: "vps", name: "VPS-NVMe1", tagline: "NVMe cloud VPS · Monthly billing", priceInr: 950,
    specs: {"vcpu": 2, "ramGb": 4, "storageGb": 40, "ramType": "DDR4", "bandwidthTb": 32, "network": "100 Mbit/s", "location": "India / Germany", "tier": "eco", "costInr": 146.4},
    features: ["2 Core CPU", "4 GB RAM", "40 GB NVMe SSD", "32 TB Monthly Bandwidth", "100 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  { id: "nvme-offer-1-5", category: "vps", name: "VPS-NVMe1.5", tagline: "NVMe cloud VPS · Monthly billing", priceInr: 1260,
    specs: {"vcpu": 4, "ramGb": 6, "storageGb": 100, "ramType": "DDR4", "bandwidthTb": 32, "network": "200 Mbit/s", "location": "India / Germany", "tier": "eco", "costInr": 246.0},
    features: ["4 Core CPU", "6 GB RAM", "100 GB NVMe SSD", "32 TB Monthly Bandwidth", "200 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  { id: "nvme-offer-2", category: "vps", name: "VPS-NVMe2", tagline: "NVMe cloud VPS · Monthly billing", priceInr: 1410, popular: true,
    specs: {"vcpu": 4, "ramGb": 8, "storageGb": 100, "ramType": "DDR4", "bandwidthTb": 32, "network": "200 Mbit/s", "location": "India / Germany", "tier": "eco", "costInr": 298.0},
    features: ["4 Core CPU", "8 GB RAM", "100 GB NVMe SSD", "32 TB Monthly Bandwidth", "200 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  { id: "nvme-offer-3", category: "vps", name: "VPS-NVMe3", tagline: "NVMe cloud VPS · Monthly billing", priceInr: 1820,
    specs: {"vcpu": 6, "ramGb": 12, "storageGb": 100, "ramType": "DDR4", "bandwidthTb": 32, "network": "400 Mbit/s", "location": "India / Germany", "tier": "eco", "costInr": 434.0},
    features: ["6 Core CPU", "12 GB RAM", "100 GB NVMe SSD", "32 TB Monthly Bandwidth", "400 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  { id: "nvme-offer-4", category: "vps", name: "VPS-NVMe4", tagline: "NVMe cloud VPS · Monthly billing", priceInr: 2860,
    specs: {"vcpu": 8, "ramGb": 24, "storageGb": 150, "ramType": "DDR4", "bandwidthTb": 32, "network": "1000 Mbit/s", "location": "India / Germany", "tier": "eco", "costInr": 791.0},
    features: ["8 Core CPU", "24 GB RAM", "150 GB NVMe SSD", "32 TB Monthly Bandwidth", "1000 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  { id: "nvme-offer-5", category: "vps", name: "VPS-NVMe5", tagline: "NVMe cloud VPS · Monthly billing", priceInr: 4910,
    specs: {"vcpu": 12, "ramGb": 48, "storageGb": 200, "ramType": "DDR4", "bandwidthTb": 32, "network": "1000 Mbit/s", "location": "India / Germany", "tier": "eco", "costInr": 1492.0},
    features: ["12 Core CPU", "48 GB RAM", "200 GB NVMe SSD", "32 TB Monthly Bandwidth", "1000 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  // SSD VPS (Linux): screenshot cost + INR 350.
  { id: "ssd-vps-3", category: "vps", name: "VPS-SSD3", tagline: "SSD Linux VPS · Monthly billing", priceInr: 849,
    specs: {"productLine": "ssd", "vcpu": 2, "ramGb": 4, "storageGb": 40, "bandwidthTb": 32, "network": "1000 Mbit/s", "costInr": 499},
    features: ["2 Core CPU", "4 GB RAM", "40 GB SSD", "32 TB Monthly Bandwidth", "1000 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  { id: "ssd-vps-4", category: "vps", name: "VPS-SSD4", tagline: "SSD Linux VPS · Monthly billing", priceInr: 1149, popular: true,
    specs: {"productLine": "ssd", "vcpu": 4, "ramGb": 6, "storageGb": 100, "bandwidthTb": 30, "network": "200 Mbit/s", "costInr": 799},
    features: ["4 Core CPU", "6 GB RAM", "100 GB SSD", "30 TB Monthly Bandwidth", "200 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  { id: "ssd-vps-5", category: "vps", name: "VPS-SSD5", tagline: "SSD Linux VPS · Monthly billing", priceInr: 1349,
    specs: {"productLine": "ssd", "vcpu": 4, "ramGb": 8, "storageGb": 100, "bandwidthTb": 32, "network": "200 Mbit/s", "costInr": 999},
    features: ["4 Core CPU", "8 GB RAM", "100 GB SSD", "32 TB Monthly Bandwidth", "200 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  { id: "ssd-vps-6", category: "vps", name: "VPS-SSD6", tagline: "SSD Linux VPS · Monthly billing", priceInr: 2249,
    specs: {"productLine": "ssd", "vcpu": 6, "ramGb": 12, "storageGb": 200, "bandwidthTb": 32, "network": "400 Mbit/s", "costInr": 1899},
    features: ["6 Core CPU", "12 GB RAM", "200 GB SSD", "32 TB Monthly Bandwidth", "400 Mbit/s Network", "Full Root / SSH", "KVM Virtualization", "DDoS Protection"] },
  // Windows VPS / RDP: screenshot cost + INR 350 profit per RDP server.
  { id: "windows-rdp-f1", category: "vps", name: "VPS-F1", tagline: "Windows VPS / RDP · Monthly billing", priceInr: 849,
    specs: {"productLine": "windows-rdp", "vcpu": 2, "ramGb": 4, "storageGb": 40, "bandwidthTb": 32, "network": "500 Mbit/s", "costInr": 499, "panel": "Windows / RDP"},
    features: ["2 Core CPU", "4 GB RAM", "40 GB SSD", "32 TB Monthly Bandwidth", "500 Mbit/s Network", "Windows License Included", "Administrator / RDP Access", "Setup After Payment Verification"] },
  { id: "windows-rdp-f2", category: "vps", name: "VPS-F2", tagline: "Windows VPS / RDP · Monthly billing", priceInr: 1349, popular: true,
    specs: {"productLine": "windows-rdp", "vcpu": 4, "ramGb": 8, "storageGb": 60, "bandwidthTb": 32, "network": "500 Mbit/s", "costInr": 999, "panel": "Windows / RDP"},
    features: ["4 Core CPU", "8 GB RAM", "60 GB SSD", "32 TB Monthly Bandwidth", "500 Mbit/s Network", "Windows License Included", "Administrator / RDP Access", "Setup After Payment Verification"] },
  { id: "windows-rdp-f3", category: "vps", name: "VPS-F3", tagline: "Windows VPS / RDP · Monthly billing", priceInr: 2249,
    specs: {"productLine": "windows-rdp", "vcpu": 6, "ramGb": 16, "storageGb": 120, "bandwidthTb": 32, "network": "500 Mbit/s", "costInr": 1899, "panel": "Windows / RDP"},
    features: ["6 Core CPU", "16 GB RAM", "120 GB SSD", "32 TB Monthly Bandwidth", "500 Mbit/s Network", "Windows License Included", "Administrator / RDP Access", "Setup After Payment Verification"] },
];




export const AVAILABLE_PLANS = PLANS.filter((plan) => !plan.retired);
export const getAvailablePlan = (id: string) => AVAILABLE_PLANS.find((plan) => plan.id === id);

export const getPlan = (id: string) => PLANS.find((p) => p.id === id);
export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const isWindowsVps = (plan: Plan) => plan.specs.productLine === "windows-rdp";
export const isSsdVps = (plan: Plan) => plan.specs.productLine === "ssd";
export const isNvmeVps = (plan: Plan) => plan.category === "vps" && !isWindowsVps(plan) && !isSsdVps(plan);

export function validateWindowsVpsOs(plan: Plan, os?: string) {
  return !isWindowsVps(plan) || !!os?.startsWith("Windows");
}
export function hasWindowsVpsCredentials(plan: Plan, credentials?: { serverIp?: string; username?: string; password?: string; controlPanel?: string; loginUrl?: string }) {
  return !isWindowsVps(plan) || !!(credentials?.serverIp && credentials.username && credentials.password && credentials.controlPanel && credentials.loginUrl);
}
