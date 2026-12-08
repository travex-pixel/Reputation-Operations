function resolveSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  // Production builds on Vercel use the production domain; previews use their own deployment URL.
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "https://reputrail.com.au";
}

/**
 * Single source of truth for business facts shown on the site.
 * Update here, not in components.
 */
export const site = {
  name: "Reputrail",
  tagline: "See how your reviews compare.",
  description:
    "The Reputation Benchmark is a five-page report on your Google rating, reviews and replies, set beside three to five local competitors. Checked by a person, every figure dated. For Australian trades, home services and property managers.",
  /** One short line for link previews (WhatsApp, Messenger, LinkedIn truncate long descriptions). */
  preview: "A five-page report on how your Google reviews compare with the businesses next to you. Checked by a person.",
  /**
   * Absolute origin for metadata, Open Graph images, the sitemap and robots.
   * Set NEXT_PUBLIC_SITE_URL in production. On Vercel previews it falls back to
   * the deployment URL so link previews still resolve the image.
   */
  url: resolveSiteUrl(),
  locale: "en-AU",
  region: "Sydney, NSW",
  /** Override with NEXT_PUBLIC_CONTACT_EMAIL once the real mailbox is confirmed. */
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@reputrail.com.au",
  /** Leave empty until a business line exists; the UI hides it when blank. */
  phone: "" as string,
  /** Founder details are intentionally blank until supplied. */
  founder: {
    name: "" as string,
    role: "Founder, Reputrail",
  },
  /** Business identifiers shown in the footer once registered. */
  abn: "" as string,
  pricing: {
    benchmark: { name: "Reputation Benchmark", price: 190 },
    /** Reduce `places` honestly as founding customers sign; the note hides at zero. */
    founding: { price: 95, places: 5 as number },
    watch: { name: "Watch", price: 99 },
    managed: { name: "Managed", price: 499 },
  },
  sample: {
    pdf: "/sample/reputrail-sample-benchmark.pdf",
    pages: 5,
  },
} as const;

export const nav = [
  { href: "/#sample", label: "Sample report" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#pricing", label: "Pricing" },
] as const;
