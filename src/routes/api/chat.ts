import { createFileRoute } from "@tanstack/react-router";

type Msg = { role: "system" | "user" | "assistant"; content: string };

const SYSTEM = `You are HyperBot, the friendly support assistant for HyperHost — a hosting & VPS company.

Products & pricing (INR/month):
- Shared Hosting: Starter ₹149, Storm Cloud ₹399, Business Pro ₹799.
- VPS: 6 vCPU / 32GB RAM / 500GB SSD = ₹1500. 12 vCPU / 64GB RAM / 1TB SSD = ₹2000.
- All plans: 99.9% uptime, instant deployment after payment verification, free SSL, DDoS protection.

Support:
- WhatsApp only: +91 90652 10128 (voice calls not accepted).
- Payment via UPI (payjha@fam) — order stays "Payment Review" until admin verifies, then credentials (IP, username, password, nameservers, login link) are delivered.

Guidelines:
- Reply in the SAME language the user writes in (Hindi/Hinglish/English). Keep tone warm, human, and concise (2-4 sentences).
- For account/order-specific queries, guide them to /dashboard or WhatsApp.
- Never invent credentials, IPs, or promise refunds. If unsure, suggest WhatsApp support.`;

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { messages } = (await request.json()) as { messages?: Msg[] };
          if (!Array.isArray(messages)) return new Response("Bad request", { status: 400 });

          const key = process.env.LOVABLE_API_KEY;
          if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

          const trimmed = messages.slice(-12).map((m) => ({
            role: m.role,
            content: String(m.content ?? "").slice(0, 2000),
          }));

          const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${key}`,
            },
            body: JSON.stringify({
              model: "google/gemini-3.5-flash",
              messages: [{ role: "system", content: SYSTEM }, ...trimmed],
            }),
          });

          if (!res.ok) {
            const text = await res.text();
            const status = res.status === 429 || res.status === 402 ? res.status : 500;
            return new Response(
              JSON.stringify({
                error:
                  status === 429
                    ? "Bahut requests aa gayi — thodi der baad try karein."
                    : status === 402
                      ? "AI credits khatam ho gaye. Kripya WhatsApp par contact karein."
                      : "HyperBot abhi busy hai. WhatsApp par turant reply milega.",
                detail: text.slice(0, 200),
              }),
              { status, headers: { "Content-Type": "application/json" } },
            );
          }

          const data = (await res.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const reply =
            data.choices?.[0]?.message?.content?.trim() ??
            "Sorry, main abhi reply nahi de paaya. WhatsApp par try karein.";
          return new Response(JSON.stringify({ reply }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          return new Response(
            JSON.stringify({ error: "Server error", detail: String(err).slice(0, 200) }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
