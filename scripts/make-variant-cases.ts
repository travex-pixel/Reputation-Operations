/**
 * Writes fictional variant cases that exercise the report template in its other states:
 * a business with no gaps, one with missing figures, and the minimum and maximum number of competitors.
 * Run: npx tsx scripts/make-variant-cases.ts   (all businesses and figures are fictional)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { observed, unavailable } from "../src/lib/benchmark/builders";
import type { AgeBand, BenchmarkCase } from "../src/lib/benchmark/types";

const base = () => JSON.parse(readFileSync("data/benchmark/sample-illustrative.json", "utf8")) as BenchmarkCase;
const at = "2026-12-07T09:30:00+11:00";
const by = "Sample Operator";
const out = (name: string, c: BenchmarkCase) => writeFileSync(`sprint/tests/fixtures/${name}.json`, JSON.stringify(c, null, 2) + "\n");

// 1. A strong business: leads on rating, replies to everything, recent reviews. No gap should be invented.
{
  const c = base();
  c.id = "RB-VARIANT-STRONG";
  const s = c.businesses[0];
  const u = s.listingUrl;
  s.name = "Wattlebrook Electrical";
  c.request = { ...c.request, businessName: s.name, industry: "Electrical" };
  c.searchQuery = "electrician inner west sydney";
  s.google = { rating: observed(4.9, by, u, at), reviewCount: observed(264, by, u, at), newestReviewAge: observed<AgeBand>("w1", by, u, at), tenthReviewAge: observed<AgeBand>("m1", by, u, at), recentLow: observed(0, by, u, at), recentReplies: observed(10, by, u, at), recentLowUnanswered: observed(0, by, u, at) };
  s.otherPlatforms = [];
  s.themes = { reviewsRead: 10, praise: ["Turning up when promised", "Clear quotes with no surprises"], complaints: [], evidence: s.themes!.evidence };
  ["Kestrel Electrical Services", "Fernleigh Electrics", "Saltbush Power & Data", "Ironbark Electrical Co"].forEach((n, i) => (c.businesses[i + 1].name = n));
  out("variant-strong", c);
}

// 2. Missing figures: the recent-review detail could not be read, and one competitor has no review-age figure.
{
  const c = base();
  c.id = "RB-VARIANT-PARTIAL";
  const s = c.businesses[0];
  s.google.tenthReviewAge = unavailable("Fewer than ten reviews could be opened");
  s.google.recentLow = unavailable("Review list would not load");
  s.google.recentReplies = unavailable("Review list would not load");
  s.google.recentLowUnanswered = unavailable("Review list would not load");
  s.themes = { reviewsRead: 0, praise: [], complaints: [], evidence: null };
  s.otherPlatforms = [];
  c.businesses[2].google.newestReviewAge = unavailable("Not shown");
  c.businesses[2].google.recentReplies = unavailable("Not shown");
  out("variant-partial", c);
}

// 3. The minimum group: three competitors, a long business name, and a tie on rating.
{
  const c = base();
  c.id = "RB-VARIANT-MINIMUM";
  c.businesses = c.businesses.slice(0, 4);
  const s = c.businesses[0];
  s.name = "Harcourt, Vale & Sons Plumbing, Gasfitting and Drainage Services";
  c.request = { ...c.request, businessName: s.name };
  s.google.rating = observed(4.6, by, s.listingUrl, at);
  out("variant-minimum", c);
}

// 4. The maximum group: five competitors. The report must still fit five pages.
{
  const c = base();
  c.id = "RB-VARIANT-MAXIMUM";
  const fifth = c.businesses[4];
  const url = "https://www.google.com/maps/search/Quillfeather%20Plumbing%20%26%20Hot%20Water%20Inner%20West%20Sydney";
  // A separate listing: every evidence link in the copy points at the new business, or the duplicate check fires.
  const extra = JSON.parse(JSON.stringify(fifth).split(fifth.listingUrl).join(url)) as BenchmarkCase["businesses"][number];
  extra.id = "c-5";
  extra.name = "Quillfeather Plumbing & Hot Water";
  extra.selection = { position: 5, reason: "Result 5 for the search, after leaving out advertisements" };
  extra.google.rating = observed(4.4, by, extra.listingUrl, at);
  extra.google.reviewCount = observed(63, by, extra.listingUrl, at);
  c.businesses.push(extra);
  out("variant-maximum", c);
}
console.log("wrote 4 variant cases to sprint/tests/fixtures/");
