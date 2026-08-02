import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.object({
  url: z.string().min(1),
  ip: z.string().nullable().optional(),
});

export type ProbeResult = {
  online: boolean;
  latencyMs: number | null;
  checkedAt: string;
  target: string;
  error?: string;
};

/** Real reachability probe for a customer's panel / server endpoint. */
export const probeService = createServerFn({ method: "POST" })
  .inputValidator((d) => schema.parse(d))
  .handler(async ({ data }): Promise<ProbeResult> => {
    const target = /^https?:\/\//i.test(data.url)
      ? data.url
      : data.ip
        ? `https://${data.ip}`
        : `https://${data.url}`;

    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(target, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "user-agent": "HyperHost-Status/1.0" },
      });
      const latencyMs = Date.now() - started;
      return {
        online: res.status > 0 && res.status < 500,
        latencyMs,
        checkedAt: new Date().toISOString(),
        target,
      };
    } catch (e) {
      return {
        online: false,
        latencyMs: null,
        checkedAt: new Date().toISOString(),
        target,
        error: e instanceof Error ? e.message : "unreachable",
      };
    } finally {
      clearTimeout(timer);
    }
  });

/** Well-known service ports we expose per product type. */
export const PORT_PROFILES: Record<"vps" | "cloud" | "shared", { port: number; label: string; hint: string; tls?: boolean }[]> = {
  shared: [
    { port: 80, label: "HTTP", hint: "Website traffic" },
    { port: 443, label: "HTTPS", hint: "Secure website", tls: true },
    { port: 2083, label: "cPanel", hint: "Control panel", tls: true },
    { port: 2096, label: "Webmail", hint: "Webmail (SSL)", tls: true },
    { port: 21, label: "FTP", hint: "File transfer" },
    { port: 3306, label: "MySQL", hint: "Database" },
  ],
  cloud: [
    { port: 80, label: "HTTP", hint: "Website traffic" },
    { port: 443, label: "HTTPS", hint: "Secure website", tls: true },
    { port: 2083, label: "cPanel", hint: "Control panel", tls: true },
    { port: 2087, label: "WHM", hint: "Server manager", tls: true },
    { port: 2096, label: "Webmail", hint: "Webmail (SSL)", tls: true },
    { port: 3306, label: "MySQL", hint: "Database" },
  ],
  vps: [
    { port: 22, label: "SSH", hint: "Root / shell access" },
    { port: 80, label: "HTTP", hint: "Web server" },
    { port: 443, label: "HTTPS", hint: "Secure web", tls: true },
    { port: 3306, label: "MySQL", hint: "Database" },
    { port: 8006, label: "Panel", hint: "VPS panel", tls: true },
    { port: 25, label: "SMTP", hint: "Outbound mail" },
  ],
};

export type PortResult = {
  port: number;
  label: string;
  hint: string;
  state: "open" | "closed" | "filtered";
  latencyMs: number | null;
};

const portsSchema = z.object({
  host: z.string().min(1).max(255),
  category: z.enum(["vps", "cloud", "shared"]),
});

/** Extract a bare hostname/IP from a URL or raw host string. */
function toHost(input: string) {
  const raw = input.trim().replace(/^https?:\/\//i, "").split("/")[0] ?? "";
  return raw.split(":")[0] ?? "";
}

/**
 * Port-by-port reachability. We open an HTTP(S) connection to each port with a
 * short timeout: a response (or a protocol/TLS error after connecting) means the
 * port accepted the connection = open; a refusal means closed; a timeout means
 * filtered by a firewall.
 */
export const probePorts = createServerFn({ method: "POST" })
  .inputValidator((d) => portsSchema.parse(d))
  .handler(async ({ data }): Promise<{ host: string; checkedAt: string; ports: PortResult[] }> => {
    const host = toHost(data.host);
    const profile = PORT_PROFILES[data.category];

    const check = async (p: (typeof profile)[number]): Promise<PortResult> => {
      const base = { port: p.port, label: p.label, hint: p.hint };
      if (!host) return { ...base, state: "filtered", latencyMs: null };

      const scheme = p.tls || p.port === 443 ? "https" : "http";
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const started = Date.now();
      try {
        await fetch(`${scheme}://${host}:${p.port}/`, {
          method: "GET",
          redirect: "manual",
          signal: controller.signal,
          headers: { "user-agent": "HyperHost-PortCheck/1.0" },
        });
        return { ...base, state: "open", latencyMs: Date.now() - started };
      } catch (e) {
        const msg = (e instanceof Error ? `${e.name} ${e.message}` : String(e)).toLowerCase();
        if (msg.includes("abort") || msg.includes("timed out") || msg.includes("timeout")) {
          return { ...base, state: "filtered", latencyMs: null };
        }
        if (msg.includes("refused") || msg.includes("econnrefused") || msg.includes("unreachable") ||
            msg.includes("enotfound") || msg.includes("dns") || msg.includes("reset")) {
          return { ...base, state: "closed", latencyMs: null };
        }
        // Connected but the port speaks a non-HTTP protocol (SSH, MySQL, TLS mismatch…)
        return { ...base, state: "open", latencyMs: Date.now() - started };
      } finally {
        clearTimeout(timer);
      }
    };

    const ports = await Promise.all(profile.map(check));
    return { host, checkedAt: new Date().toISOString(), ports };
  });
