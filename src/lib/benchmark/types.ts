/**
 * Reputation Benchmark: domain model.
 *
 * One rule governs everything here: a number is either backed by a dated
 * piece of evidence recorded by a person, or it is null. Nothing in this
 * module may turn a null into a number.
 */

/** How a value reached us. Only the first two can make a metric "verified". */
export type Method =
  | "operator_observed" // a person read it on the public source and recorded it
  | "public_register" // an official register (ABN Lookup, licence check)
  | "owner_supplied" // the business told us; not independently checked
  | "third_party_page"; // a directory or aggregator page; indicative only

export interface Evidence {
  /** Human name of the source, e.g. "Google Business Profile (public listing)". */
  source: string;
  /** Where it was observed. */
  url: string;
  /** ISO date-time of the observation. */
  observedAt: string;
  /** Who observed it. */
  observer: string;
  method: Method;
  /** Optional: screenshot filename or other note kept privately by the operator. */
  note?: string;
}

export interface Metric<T> {
  value: T | null;
  evidence: Evidence | null;
  /** Why there is no value: "not shown on listing", "not checked", "could not open". */
  unavailableReason?: string;
}

export type MetricStatus = "verified" | "indicative" | "stale" | "unavailable";

/**
 * Google shows review dates as relative phrases ("3 weeks ago"), not dates.
 * We record the phrase as a band and never pretend to more precision.
 */
export const AGE_BANDS = [
  { key: "w1", label: "within the last week", short: "< 1 week", midDays: 4, maxDays: 7 },
  { key: "m1", label: "1 to 4 weeks ago", short: "1-4 weeks", midDays: 18, maxDays: 30 },
  { key: "m3", label: "1 to 2 months ago", short: "1-2 months", midDays: 50, maxDays: 89 },
  { key: "m6", label: "3 to 5 months ago", short: "3-5 months", midDays: 125, maxDays: 179 },
  { key: "m12", label: "6 to 11 months ago", short: "6-11 months", midDays: 260, maxDays: 364 },
  { key: "y1", label: "about a year ago", short: "~1 year", midDays: 450, maxDays: 729 },
  { key: "y2", label: "2 or more years ago", short: "2+ years", midDays: 900, maxDays: 99999 },
] as const;
export type AgeBand = (typeof AGE_BANDS)[number]["key"];

export interface GoogleMetrics {
  /** Star rating as displayed, one decimal. */
  rating: Metric<number>;
  /** Total number of reviews as displayed. */
  reviewCount: Metric<number>;
  /** Age of the newest review, as displayed. */
  newestReviewAge: Metric<AgeBand>;
  /** Age of the 10th newest review (listing sorted by newest): the pace of recent reviews. */
  tenthReviewAge: Metric<AgeBand>;
  /** Of the 10 most recent reviews, how many are 3 stars or lower. */
  recentLow: Metric<number>;
  /** Of the 10 most recent reviews, how many carry a reply from the owner. */
  recentReplies: Metric<number>;
  /** Of the low reviews counted in recentLow, how many have no owner reply. */
  recentLowUnanswered: Metric<number>;
}

/** The only keys a case may carry under `google` and `listing`. Anything else is refused, never printed. */
export const GOOGLE_KEYS = ["rating", "reviewCount", "newestReviewAge", "tenthReviewAge", "recentLow", "recentReplies", "recentLowUnanswered"] as const;
export const LISTING_KEYS = ["websiteLinked", "hoursShown", "claimed"] as const;

export interface OtherPlatform {
  platform: string; // "Facebook", "ProductReview", "hipages", "Trustpilot" ...
  rating: Metric<number>;
  reviewCount: Metric<number>;
}

export interface ListingBasics {
  websiteLinked: Metric<boolean>;
  hoursShown: Metric<boolean>;
  /** False when the listing shows "Own this business?" / "Claim this business". */
  claimed: Metric<boolean>;
}

/** The operator's own notes from reading reviews. No reviewer names, no quotations. */
export interface Themes {
  reviewsRead: number;
  praise: string[];
  complaints: string[];
  evidence: Evidence | null;
}

export interface Identity {
  confirmed: boolean;
  confirmedBy?: string;
  confirmedAt?: string;
  /** What was matched: "phone matches website", "address matches intake" ... */
  basis: string[];
  note?: string;
}

export interface BusinessRecord {
  id: string;
  role: "subject" | "competitor";
  /** Name as displayed on the listing, typed or confirmed by the operator. */
  name: string;
  suburb: string;
  /** Link to the public Google listing the figures were read from. */
  listingUrl: string;
  /** Google place ID, if known. The only Google API value that may be stored. */
  placeId?: string;
  identity: Identity;
  /** Competitors only: how this business was selected. */
  selection?: { position: number; reason: string };
  google: GoogleMetrics;
  /** Subject only. */
  listing?: ListingBasics;
  otherPlatforms?: OtherPlatform[];
  themes?: Themes;
}

export interface BenchmarkRequest {
  businessName: string;
  suburb: string;
  industry: string;
  contactName?: string;
  /** Email or mobile of the requester. Never printed in the report. */
  contact?: string;
  listingLink?: string;
  receivedAt: string;
  channel: "website" | "phone" | "sms" | "email" | "in_person" | "test";
  note?: string;
}

export interface BenchmarkCase {
  schema: 1;
  id: string;
  createdAt: string;
  updatedAt: string;
  request: BenchmarkRequest;
  /** Name printed as "Verified by". */
  operator: string;
  /** The exact search used to choose competitors, e.g. "plumber Marrickville". */
  searchQuery: string;
  searchObservedAt?: string;
  businesses: BusinessRecord[];
  /** Optional paragraph in the operator's own words for the summary. */
  operatorNote?: string;
  /** IDs of warnings the operator has read and accepted. */
  acknowledged: string[];
  status: "draft" | "issued";
  issuedAt?: string;
  /** True for fixtures and demonstrations; printed on every page. */
  illustrative?: boolean;
  /** Operator's own record of fulfilment time, in minutes. Measurement only; nothing else reads it. */
  minutesSpent?: number;
}

export interface Flag {
  id: string;
  severity: "block" | "warn" | "info";
  businessId?: string;
  message: string;
  fix: string;
}

export const emptyMetric = <T,>(reason = "not checked"): Metric<T> => ({ value: null, evidence: null, unavailableReason: reason });

export function emptyGoogle(): GoogleMetrics {
  return {
    rating: emptyMetric(),
    reviewCount: emptyMetric(),
    newestReviewAge: emptyMetric(),
    tenthReviewAge: emptyMetric(),
    recentLow: emptyMetric(),
    recentReplies: emptyMetric(),
    recentLowUnanswered: emptyMetric(),
  };
}
