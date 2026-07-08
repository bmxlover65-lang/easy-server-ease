import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { type Plan, inr } from "@/lib/plans";

export function PlanCard({ plan }: { plan: Plan }) {
  const featured = plan.popular;
  return (
    <div
      className={`relative flex flex-col rounded-2xl border p-6 transition-all ${
        featured
          ? "border-brand bg-white shadow-brand ring-2 ring-brand/20"
          : "border-hairline bg-white hover:border-brand/40 hover:shadow-lg"
      }`}
    >
      {featured && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 text-xs font-bold uppercase tracking-wide text-white">
          Most Popular
        </div>
      )}
      <h3 className="text-lg font-bold text-brand-dark">{plan.name}</h3>
      <p className="mt-1 text-sm text-ink-mute">{plan.tagline}</p>
      <div className="mt-4 flex items-baseline gap-1">
        <span className="text-4xl font-extrabold text-brand-dark">{inr(plan.priceInr)}</span>
        <span className="text-sm text-ink-mute">/mo</span>
      </div>
      <ul className="mt-5 flex-1 space-y-2 text-sm text-ink-soft">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <Link
        to="/checkout/$planId"
        params={{ planId: plan.id }}
        className={`mt-6 block rounded-xl px-4 py-3 text-center text-sm font-bold transition-all ${
          featured
            ? "bg-brand text-white hover:bg-brand-dark"
            : "bg-brand-dark text-white hover:bg-brand"
        }`}
      >
        Order Now
      </Link>
    </div>
  );
}
