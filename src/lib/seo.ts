/**
 * Central SEO helpers.
 *
 * Every public route calls `seoHead()` so titles, descriptions, canonical URLs,
 * Open Graph / Twitter cards and JSON-LD structured data stay consistent.
 */

export const SITE_URL = "https://www.hyperhostbe.com";
export const SITE_NAME = "HyperHost";
export const SITE_LEGAL_NAME = "HyperHost (HyperHostBE)";
export const OG_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/09c41366-d78c-4f65-b514-836030e905d5";
export const WHATSAPP_E164 = "+919065210128";
export const SUPPORT_EMAIL = "support@hyperhostbe.com";

export function canonical(path: string): string {
  if (!path.startsWith("/")) path = `/${path}`;
  return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path.replace(/\/$/, "")}`;
}

type JsonLd = Record<string, unknown>;

export interface SeoInput {
  path: string;
  title: string;
  description: string;
  /** Comma separated focus keywords. */
  keywords?: string;
  image?: string;
  type?: "website" | "article" | "product";
  /** Extra JSON-LD graphs to embed on the page. */
  jsonLd?: JsonLd[];
  noindex?: boolean;
}

export function seoHead(input: SeoInput) {
  const url = canonical(input.path);
  const image = input.image ?? OG_IMAGE;
  const graphs: JsonLd[] = [...(input.jsonLd ?? [])];

  return {
    meta: [
      { title: input.title },
      { name: "description", content: input.description },
      ...(input.keywords ? [{ name: "keywords", content: input.keywords }] : []),
      ...(input.noindex
        ? [{ name: "robots", content: "noindex, nofollow" }]
        : [{ name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" }]),
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: "en_IN" },
      { property: "og:url", content: url },
      { property: "og:type", content: input.type ?? "website" },
      { property: "og:title", content: input.title },
      { property: "og:description", content: input.description },
      { property: "og:image", content: image },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: input.title },
      { name: "twitter:description", content: input.description },
      { name: "twitter:image", content: image },
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: graphs.map((g) => ({
      type: "application/ld+json",
      children: JSON.stringify(g),
    })),
  };
}

/* --------------------------- reusable JSON-LD ---------------------------- */

export const organizationLd: JsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  legalName: SITE_LEGAL_NAME,
  alternateName: ["Hyper Host", "HyperHostBE", "Hyper Host BE", "HyperHost India"],
  url: `${SITE_URL}/`,
  logo: { "@type": "ImageObject", url: `${SITE_URL}/favicon.png` },
  image: OG_IMAGE,
  description:
    "HyperHost is an Indian cloud hosting company offering NVMe web hosting, cPanel hosting and fully managed KVM VPS servers with instant activation and 24×7 WhatsApp support.",
  areaServed: ["IN", "NP", "LK", "US", "DE"],
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer support",
      telephone: WHATSAPP_E164,
      email: SUPPORT_EMAIL,
      availableLanguage: ["en", "hi"],
      areaServed: "IN",
    },
  ],
  sameAs: [`https://wa.me/${WHATSAPP_E164.replace("+", "")}`],
};

export const websiteLd: JsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: `${SITE_URL}/`,
  name: SITE_NAME,
  inLanguage: "en-IN",
  publisher: { "@id": `${SITE_URL}/#organization` },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/plan-finder?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
};

export function breadcrumbLd(items: { name: string; path: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: canonical(it.path),
    })),
  };
}

export function faqLd(faqs: { q: string; a: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function productListLd(
  name: string,
  path: string,
  products: { name: string; description: string; price: number; url?: string }[],
): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: canonical(path),
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: p.name,
        description: p.description,
        brand: { "@type": "Brand", name: SITE_NAME },
        url: canonical(p.url ?? path),
        offers: {
          "@type": "Offer",
          price: p.price,
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
          url: canonical(p.url ?? path),
        },
      },
    })),
  };
}

export function serviceLd(opts: { name: string; description: string; path: string; price?: number }): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: opts.name,
    serviceType: "Web hosting",
    description: opts.description,
    url: canonical(opts.path),
    provider: { "@id": `${SITE_URL}/#organization` },
    areaServed: ["IN", "NP", "LK"],
    ...(opts.price
      ? { offers: { "@type": "Offer", price: opts.price, priceCurrency: "INR", availability: "https://schema.org/InStock" } }
      : {}),
  };
}
