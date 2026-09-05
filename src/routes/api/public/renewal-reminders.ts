import { createFileRoute } from "@tanstack/react-router";

/**
 * Renewal reminder job.
 *
 * Call once a day (external scheduler / pg_cron):
 *   POST /api/public/renewal-reminders   header: x-cron-key: <RENEWAL_CRON_KEY>
 *
 * Emails every active customer 7, 3 and 1 days before their paid period ends,
 * once per milestone (deduped through audit_log + email idempotency key).
 */
export const Route = createFileRoute("/api/public/renewal-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env["RENEWAL_CRON_KEY"];
        if (!key) return new Response("Cron key not configured", { status: 500 });
        if (request.headers.get("x-cron-key") !== key) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { runRenewalReminders } = await import("@/lib/renewals.server");
        try {
          const res = await runRenewalReminders();
          return Response.json({ ok: true, ...res });
        } catch (e) {
          return new Response((e as Error).message, { status: 500 });
        }
      },
    },
  },
});
