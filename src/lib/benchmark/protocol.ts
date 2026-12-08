import { AGE_BANDS, type AgeBand, type BenchmarkCase, type BusinessRecord, type Evidence, type Metric, type MetricStatus, type Themes } from "./types";

/**
 * The verification protocol: what must be checked, how fresh it must be,
 * and exactly what the operator is asked to do. Changing a number here
 * changes the methodology page of every report, so change it deliberately.
 */
export const PROTOCOL = {
  version: "1.0",
  /** A figure older than this on the day of issue is no longer "verified". */
  freshDays: 14,
  /** Minimum comparators with a verified rating and review count. */
  minCompetitors: 3,
  maxCompetitors: 5,
  /** How many recent reviews the operator reads on each listing. */
  recentWindow: 10,
  /** A rating difference smaller than this is not called a gap. */
  ratingGap: 0.2,
  /** Review count below this share of the comparator median is called a volume gap. */
  volumeShare: 0.5,
  /** Minimum reviews read before complaint themes are reported. */
  minReviewsForThemes: 5,
  /** The most reviews one person is taken to have read in full for one report. */
  maxReviewsRead: 100,
  /** A review count above this is treated as a typing mistake. */
  maxReviewCount: 500_000,
  googleSource: "Google Business Profile (public listing)",
} as const;

const VERIFYING: Evidence["method"][] = ["operator_observed", "public_register"];

export function daysBetween(aIso: string, bIso: string): number {
  return Math.floor((new Date(bIso).getTime() - new Date(aIso).getTime()) / 86_400_000);
}
/** Exact age in days, not floored. Negative means the observation is dated after `asOf`. */
export function ageInDays(observedIso: string, asOf: string): number {
  return (new Date(asOf).getTime() - new Date(observedIso).getTime()) / 86_400_000;
}
/** Allowance for a phone clock running ahead of the server, in days (ten minutes). */
export const CLOCK_SKEW_DAYS = 10 / 1440;
export const isFutureDated = (observedIso: string, asOf: string) => !(ageInDays(observedIso, asOf) >= -CLOCK_SKEW_DAYS);

/** True for a web address a reader can safely open: https only. */
export function isHttpsUrl(s: unknown): boolean {
  if (typeof s !== "string") return false;
  try {
    const u = new URL(s.trim());
    return u.protocol === "https:" && u.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Evidence is complete when it names a source, a person, a time and an https address. Blank or whitespace does not count. */
export function evidenceComplete(ev: Evidence | null | undefined): ev is Evidence {
  if (!ev) return false;
  const text = (s: unknown) => typeof s === "string" && s.trim().length > 0;
  return text(ev.source) && text(ev.observer) && text(ev.observedAt) && isHttpsUrl(ev.url);
}

/** The status of a piece of evidence on its own: complete, by an accepted method, dated and fresh. */
function evidenceStatus(ev: Evidence | null | undefined, asOf: string): Exclude<MetricStatus, "unavailable"> {
  if (!evidenceComplete(ev)) return "indicative";
  if (!VERIFYING.includes(ev.method)) return "indicative";
  const age = ageInDays(ev.observedAt, asOf);
  if (!Number.isFinite(age) || age < -CLOCK_SKEW_DAYS) return "indicative"; // unreadable or future date: never trusted
  if (age > PROTOCOL.freshDays) return "stale";
  return "verified";
}

/** Status is derived, never stored, so it cannot drift from the evidence. */
export function statusOf<T>(m: Metric<T> | undefined, asOf: string): MetricStatus {
  if (!m || m.value === null || m.value === undefined) return "unavailable";
  return evidenceStatus(m.evidence, asOf);
}

/**
 * The operator's review notes, or null. They are reported only when they carry the same
 * standard of evidence as a figure, and a believable count of reviews read.
 */
export function verifiedThemes(t: Themes | undefined, asOf: string): Themes | null {
  if (!t) return null;
  if (!Number.isInteger(t.reviewsRead) || t.reviewsRead < PROTOCOL.minReviewsForThemes || t.reviewsRead > PROTOCOL.maxReviewsRead) return null;
  if (evidenceStatus(t.evidence, asOf) !== "verified") return null;
  return t;
}

export const isVerified = <T,>(m: Metric<T> | undefined, asOf: string) => statusOf(m, asOf) === "verified";

/** A verified value or null. The only way analysis code may read a metric. */
export function verified<T>(m: Metric<T> | undefined, asOf: string): T | null {
  return isVerified(m, asOf) ? (m!.value as T) : null;
}

export const ageBand = (k: AgeBand | null) => AGE_BANDS.find((b) => b.key === k) ?? null;

export function googleSearchUrl(query: string) {
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}`;
}

export function listingUrlFor(b: Pick<BusinessRecord, "listingUrl" | "placeId" | "name" | "suburb">) {
  if (b.listingUrl) return b.listingUrl;
  if (b.placeId) return `https://www.google.com/maps/place/?q=place_id:${b.placeId}`;
  return googleSearchUrl(`${b.name} ${b.suburb}`.trim());
}

export interface WorksheetItem {
  businessId: string;
  business: string;
  role: BusinessRecord["role"];
  key: string;
  label: string;
  instruction: string;
  required: boolean;
  status: MetricStatus;
  openUrl: string;
}

const SUBJECT_ITEMS: [keyof BusinessRecord["google"], string, string, boolean][] = [
  ["rating", "Star rating", "Read the rating shown beside the stars at the top of the listing. One decimal, exactly as displayed.", true],
  ["reviewCount", "Number of reviews", "Read the review count shown beside the rating.", true],
  ["newestReviewAge", "Age of the newest review", "Open Reviews, sort by Newest, and record how long ago the first review was posted.", true],
  ["tenthReviewAge", "Age of the 10th newest review", "Still sorted by Newest, count down to the tenth review and record how long ago it was posted.", false],
  ["recentLow", "Low reviews in the last 10", "Of the ten newest reviews, count those with 3 stars or fewer.", true],
  ["recentReplies", "Owner replies in the last 10", "Of the ten newest reviews, count those with a reply from the owner.", true],
  ["recentLowUnanswered", "Low reviews with no reply", "Of the low reviews you just counted, how many have no reply from the owner.", true],
];
const COMPETITOR_ITEMS = SUBJECT_ITEMS.filter(([k]) => ["rating", "reviewCount", "newestReviewAge", "recentReplies"].includes(k)).map(
  ([k, l, i]) => [k, l, i, k === "rating" || k === "reviewCount"] as [keyof BusinessRecord["google"], string, string, boolean],
);

/** Everything a person must look at, in order, with the link to open. */
export function worksheet(c: BenchmarkCase, asOf: string): WorksheetItem[] {
  const items: WorksheetItem[] = [];
  for (const b of c.businesses) {
    const openUrl = listingUrlFor(b);
    if (!b.identity.confirmed) {
      items.push({
        businessId: b.id,
        business: b.name,
        role: b.role,
        key: "identity",
        label: "Confirm this is the right business",
        instruction:
          b.role === "subject"
            ? "Open the listing. Check the name, suburb and at least one of phone number or website against what the requester gave you."
            : "Open the listing. Check it is a trading business in the same trade serving the same area, not a directory or an advertisement.",
        required: true,
        status: "unavailable",
        openUrl,
      });
    }
    for (const [key, label, instruction, required] of b.role === "subject" ? SUBJECT_ITEMS : COMPETITOR_ITEMS) {
      items.push({ businessId: b.id, business: b.name, role: b.role, key: `google.${key}`, label, instruction, required, status: statusOf(b.google[key] as Metric<unknown>, asOf), openUrl });
    }
  }
  return items;
}

/** Manual effort still outstanding for the businesses already in the case, in minutes. These per-item figures are estimates, not yet timed on live listings. */
export function remainingMinutes(items: WorksheetItem[]): number {
  const per: Record<string, number> = { identity: 1.5, "google.rating": 0.3, "google.reviewCount": 0.2, "google.newestReviewAge": 0.7, "google.tenthReviewAge": 0.6, "google.recentLow": 1.2, "google.recentReplies": 1.0, "google.recentLowUnanswered": 0.5 };
  return Math.ceil(items.filter((i) => i.status !== "verified").reduce((s, i) => s + (per[i.key] ?? 0.5), 0));
}

/**
 * Manual effort still outstanding for the whole case, in minutes, including
 * choosing competitors that have not been added yet. An estimate, not a measurement.
 */
export function outstandingMinutes(c: BenchmarkCase, asOf: string): number {
  const have = c.businesses.filter((b) => b.role === "competitor").length;
  const missing = Math.max(0, PROTOCOL.minCompetitors - have);
  const perNewCompetitor = 1.5 + 0.3 + 0.2 + 0.7 + 1.0; // identity plus the four competitor items
  const selection = missing > 0 ? 3 : 0; // running the search and reading down the results
  return Math.ceil(remainingMinutes(worksheet(c, asOf)) + selection + missing * perNewCompetitor);
}
