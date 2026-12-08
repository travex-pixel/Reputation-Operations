/** Shared fixtures for the benchmark engine tests. Not a test file. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { observed, unavailable } from "../../src/lib/benchmark/builders";
import type { AgeBand, BenchmarkCase, BusinessRecord, Flag, Metric } from "../../src/lib/benchmark/types";

export const ASOF = "2026-12-08T10:00:00+11:00";
export const AT = "2026-12-07T09:30:00+11:00";
export const BY = "Test Operator";
export const ROOT = path.resolve(__dirname, "../..");
export const SAMPLE_PATH = path.join(ROOT, "data/benchmark/sample-illustrative.json");

export const sampleCase = (): BenchmarkCase => JSON.parse(readFileSync(SAMPLE_PATH, "utf8"));
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** ISO timestamp `days` (may be fractional) before ASOF. */
export const daysBefore = (days: number, from = ASOF) => new Date(new Date(from).getTime() - days * 86_400_000).toISOString();

type Opt<T> = T | null | undefined; // undefined = use default, null = unavailable

export interface SubjectVals {
  rating?: Opt<number>;
  count?: Opt<number>;
  newest?: Opt<AgeBand>;
  tenth?: Opt<AgeBand>;
  low?: Opt<number>;
  replies?: Opt<number>;
  lowUn?: Opt<number>;
  at?: string;
}
export interface CompVals {
  rating?: Opt<number>;
  count?: Opt<number>;
  newest?: Opt<AgeBand>;
  replies?: Opt<number>;
  at?: string;
}

const pick = <T,>(v: Opt<T>, def: T | null): T | null => (v === undefined ? def : v);
const metric = <T,>(v: T | null, url: string, at: string): Metric<T> => (v === null ? unavailable<T>("not checked") : observed(v, BY, url, at));

/** Complete, current evidence for review themes: where the reviews were read, when and by whom. */
export const themeEvidence = (at = AT) => observed(0, BY, "https://www.google.com/maps/search/subject-co", at).evidence;

/** Baseline subject: no gap, no strength, nothing worth a finding. */
export function subject(v: SubjectVals = {}, extra: Partial<BusinessRecord> = {}): BusinessRecord {
  const url = "https://www.google.com/maps/search/subject-co";
  const at = v.at ?? AT;
  return {
    id: "s-1", role: "subject", name: "Subject Co Plumbing", suburb: "Testville", listingUrl: url,
    identity: { confirmed: true, confirmedBy: BY, confirmedAt: AT, basis: ["phone matches"] },
    google: {
      rating: metric(pick(v.rating, 4.7), url, at),
      reviewCount: metric(pick(v.count, 100), url, at),
      newestReviewAge: metric<AgeBand>(pick(v.newest, "w1"), url, at),
      tenthReviewAge: metric<AgeBand>(pick(v.tenth, "m3"), url, at),
      recentLow: metric(pick(v.low, 0), url, at),
      recentReplies: metric(pick(v.replies, 5), url, at),
      recentLowUnanswered: metric(pick(v.lowUn, 0), url, at),
    },
    listing: { websiteLinked: unavailable("not checked"), hoursShown: unavailable("not checked"), claimed: unavailable("not checked") },
    otherPlatforms: [],
    themes: { reviewsRead: 0, praise: [], complaints: [], evidence: null },
    ...extra,
  };
}

/** Baseline competitor: 4.8 stars, 100 reviews, newest within a week, replies not collected. */
export function competitor(n: number, v: CompVals = {}, extra: Partial<BusinessRecord> = {}): BusinessRecord {
  const url = `https://www.google.com/maps/search/competitor-${n}`;
  const at = v.at ?? AT;
  return {
    id: `c-${n}`, role: "competitor", name: `Competitor ${n} Plumbing`, suburb: "Testville", listingUrl: url,
    identity: { confirmed: true, confirmedBy: BY, confirmedAt: AT, basis: ["same trade"] },
    selection: { position: n, reason: `Result ${n}` },
    google: {
      rating: metric(pick(v.rating, 4.8), url, at),
      reviewCount: metric(pick(v.count, 100), url, at),
      newestReviewAge: metric<AgeBand>(pick(v.newest, "w1"), url, at),
      tenthReviewAge: unavailable("not collected"),
      recentLow: unavailable("not collected"),
      recentReplies: metric(pick(v.replies, null), url, at),
      recentLowUnanswered: unavailable("not collected"),
    },
    ...extra,
  };
}

export function makeCase(opts: { subject?: SubjectVals; comps?: CompVals[]; businesses?: BusinessRecord[]; extra?: Partial<BenchmarkCase> } = {}): BenchmarkCase {
  const comps = (opts.comps ?? [{}, {}, {}]).map((v, i) => competitor(i + 1, v));
  return {
    schema: 1, id: "RB-TEST-0001", createdAt: AT, updatedAt: AT,
    request: { businessName: "Subject Co Plumbing", suburb: "Testville", industry: "Plumbing", receivedAt: AT, channel: "test" },
    operator: BY, searchQuery: "plumber testville", searchObservedAt: AT,
    businesses: opts.businesses ?? [subject(opts.subject), ...comps],
    acknowledged: [], status: "draft",
    ...opts.extra,
  };
}

export const find = (flags: Flag[], id: string) => flags.find((f) => f.id === id);
export const ids = (flags: Flag[]) => flags.map((f) => f.id);
export const biz = (c: BenchmarkCase, id: string) => c.businesses.find((b) => b.id === id)!;
