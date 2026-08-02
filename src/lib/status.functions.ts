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
