/**
 * Writes the illustrative sample case used on the website and in tests.
 * Every business and figure in it is fictional. Run: npx tsx scripts/make-sample-case.ts
 */
import { writeFileSync } from "node:fs";
import { observed } from "../src/lib/benchmark/builders";
import { emptyGoogle, type BenchmarkCase, type BusinessRecord, type AgeBand } from "../src/lib/benchmark/types";

const at = "2026-12-07T09:30:00+11:00";
const by = "Sample Operator";
const url = (slug: string) => `https://www.google.com/maps/search/${slug}`;

function comp(id: string, name: string, position: number, rating: number, count: number, newest: AgeBand, replies: number): BusinessRecord {
  const u = url(encodeURIComponent(`${name} Inner West Sydney`));
  return {
    id, role: "competitor", name, suburb: "Inner West", listingUrl: u,
    identity: { confirmed: true, confirmedBy: by, confirmedAt: at, basis: ["same trade", "serves the same suburbs", "not an advertisement or directory"] },
    selection: { position, reason: `Result ${position} for the search, after leaving out advertisements` },
    google: { ...emptyGoogle(), rating: observed(rating, by, u, at), reviewCount: observed(count, by, u, at), newestReviewAge: observed(newest, by, u, at), recentReplies: observed(replies, by, u, at) },
  };
}

const su = url(encodeURIComponent("Harcourt and Vale Plumbing Inner West Sydney"));
const subject: BusinessRecord = {
  id: "s-sample", role: "subject", name: "Harcourt & Vale Plumbing", suburb: "Inner West", listingUrl: su,
  identity: { confirmed: true, confirmedBy: by, confirmedAt: at, basis: ["phone number matches the request", "website matches the listing"] },
  google: {
    rating: observed(4.3, by, su, at),
    reviewCount: observed(41, by, su, at),
    newestReviewAge: observed<AgeBand>("m6", by, su, at),
    tenthReviewAge: observed<AgeBand>("y1", by, su, at),
    recentLow: observed(3, by, su, at),
    recentReplies: observed(2, by, su, at),
    recentLowUnanswered: observed(2, by, su, at),
  },
  listing: { websiteLinked: observed(true, by, su, at), hoursShown: observed(true, by, su, at), claimed: observed(true, by, su, at) },
  otherPlatforms: [{ platform: "ProductReview", rating: observed(3.6, by, "https://www.productreview.com.au/", at, "ProductReview.com.au (public page)"), reviewCount: observed(7, by, "https://www.productreview.com.au/", at, "ProductReview.com.au (public page)") }],
  themes: {
    reviewsRead: 10,
    praise: ["Tidy work and a clean site at the end of the job", "Fair pricing explained before work starts"],
    complaints: ["Not being told when the plumber was running late", "Slow to return calls after the job"],
    evidence: { source: "Google Business Profile (public listing)", url: su, observedAt: at, observer: by, method: "operator_observed" },
  },
};

const sample: BenchmarkCase = {
  schema: 1,
  id: "RB-SAMPLE-0001",
  createdAt: at,
  updatedAt: at,
  request: { businessName: "Harcourt & Vale Plumbing", suburb: "Inner West, Sydney", industry: "Plumbing", receivedAt: at, channel: "test", note: "Illustrative sample" },
  operator: by,
  searchQuery: "plumber inner west sydney",
  searchObservedAt: at,
  businesses: [
    subject,
    comp("c-1", "Bellbird Plumbing Group", 1, 4.8, 212, "w1", 9),
    comp("c-2", "Tidewater Plumbing & Gas", 2, 4.6, 97, "m1", 6),
    comp("c-3", "Ashgrove Drainage & Plumbing", 3, 4.9, 318, "w1", 10),
    comp("c-4", "Corella 24-Hour Plumbing", 4, 4.1, 28, "m6", 0),
  ],
  acknowledged: [],
  status: "draft",
  illustrative: true,
};
writeFileSync("data/benchmark/sample-illustrative.json", JSON.stringify(sample, null, 2) + "\n");
console.log("wrote data/benchmark/sample-illustrative.json");
