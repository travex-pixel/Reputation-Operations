import { analyse, fmtHalf, ordinal, recommend, type Analysis, type Opportunity, type Recommendation, type Row } from "./analyse";
import { readiness } from "./checks";
import { AGE_BANDS, GOOGLE_KEYS, LISTING_KEYS } from "./types";
import { PROTOCOL, isHttpsUrl, statusOf, verifiedThemes } from "./protocol";
import type { BenchmarkCase, BusinessRecord, Evidence, Flag, Metric, MetricStatus } from "./types";

export interface EvidenceRow {
  business: string;
  isSubject: boolean;
  metric: string;
  value: string;
  status: MetricStatus;
  source: string;
  observed: string; // formatted date
  observer: string;
  url: string;
}

export interface MatrixCell {
  text: string;
  status: MetricStatus | "not_collected";
}
/** One line per business: the Google figures side by side, as recorded. */
export interface MatrixRow {
  business: string;
  isSubject: boolean;
  cells: MatrixCell[]; // rating, reviews, newest, 10th newest, low of 10, replies of 10, low unanswered
  recorded: string;
  /** Date and time of the latest reading, Sydney time. */
  recordedAt: string;
  observer: string;
  /** The public page the figures were read from. */
  url: string;
}
export const MATRIX_COLUMNS = ["Rating", "Reviews", "Newest", "10th newest", "Low", "Replies", "Low, no reply"] as const;
const MATRIX_KEYS = ["rating", "reviewCount", "newestReviewAge", "tenthReviewAge", "recentLow", "recentReplies", "recentLowUnanswered"] as const;
const COMPETITOR_KEYS = new Set<string>(["rating", "reviewCount", "newestReviewAge", "recentReplies"]);

export interface ReportModel {
  id: string;
  illustrative: boolean;
  draft: boolean;
  preparedFor: string;
  industry: string;
  area: string;
  preparedOn: string; // formatted
  asOf: string; // ISO
  dataFrom: string; // formatted earliest observation
  dataTo: string;
  verifiedBy: string;
  searchQuery: string;
  keyFigures: { label: string; value: string; note: string }[];
  summary: string[]; // sentences
  operatorNote: string;
  rows: Row[];
  ratingMedian: number | null;
  countMedian: number | null;
  repliesMedian: number | null;
  opportunities: Opportunity[]; // top three (may be fewer)
  opportunitiesNote: string;
  recommendations: Recommendation[];
  /** Every finding the evidence supports, in priority order. The verifier reads these. */
  findings: Opportunity[];
  recent: { low: number | null; lowUnanswered: number | null; replies: number | null; window: number } | null;
  themes: { reviewsRead: number; praise: string[]; complaints: string[] } | null;
  otherPlatforms: { platform: string; rating: string; reviews: string }[];
  notAssessed: string[];
  evidence: EvidenceRow[];
  matrix: MatrixRow[];
  extras: EvidenceRow[];
  competitorNotes: { name: string; reason: string }[];
  flagsOpen: Flag[];
  protocolVersion: string;
}

const fmtDate = (iso: string) => new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "Australia/Sydney" }).format(new Date(iso));
const fmtDateTime = (iso: string) => `${new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Australia/Sydney" }).format(new Date(iso))}, Sydney time`;
const fmtShort = (iso: string) => new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" }).format(new Date(iso));
const METRIC_LABEL: Record<string, string> = {
  rating: "Google rating",
  reviewCount: "Google review count",
  newestReviewAge: "Newest review",
  tenthReviewAge: "10th newest review",
  recentLow: "Reviews of 3 stars or lower, last 10",
  recentReplies: "Owner replies, last 10",
  recentLowUnanswered: "Low reviews without a reply, last 10",
  websiteLinked: "Website linked on listing",
  hoursShown: "Opening hours shown",
  claimed: "Profile claimed",
};
const GOOGLE_LABELS: Record<string, string> = Object.fromEntries(["rating", "reviewCount", "newestReviewAge", "tenthReviewAge", "recentLow", "recentReplies", "recentLowUnanswered"].map((k) => [k, METRIC_LABEL[k]]));
const fmtValue = (key: string, v: unknown): string => {
  if (v === null || v === undefined) return "Not available";
  if (key === "rating") return (v as number).toFixed(1);
  if (key.endsWith("Age")) return AGE_BANDS.find((b) => b.key === v)?.label ?? String(v);
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
};

function evidenceRows(c: BenchmarkCase, asOf: string): EvidenceRow[] {
  const out: EvidenceRow[] = [];
  const push = (b: BusinessRecord, label: string, key: string, m: Metric<unknown>) => {
    const ev: Evidence | null = m.evidence;
    out.push({
      business: b.name,
      isSubject: b.role === "subject",
      metric: label,
      // The operator's reason for a blank stays in the case file. It is free text, so it is not printed.
      value: m.value === null ? "Not available" : fmtValue(key, m.value),
      status: statusOf(m, asOf),
      source: ev?.source ?? "",
      observed: ev?.observedAt ? fmtDate(ev.observedAt) : "",
      observer: ev?.observer ?? "",
      url: ev?.url ?? "",
    });
  };
  const ordered = [...c.businesses].sort((a, b) => (a.role === b.role ? 0 : a.role === "subject" ? -1 : 1));
  for (const b of ordered) {
    // Fixed key lists only: a key the system does not know is never read, labelled or printed.
    const keys: readonly string[] = b.role === "subject" ? GOOGLE_KEYS : ["rating", "reviewCount", "newestReviewAge", "recentReplies"];
    for (const k of keys) push(b, METRIC_LABEL[k], k, b.google[k as keyof BusinessRecord["google"]] as Metric<unknown>);
    if (b.role === "subject") {
      if (b.listing) for (const k of LISTING_KEYS) if (b.listing[k] && b.listing[k].value !== null) push(b, METRIC_LABEL[k], k, b.listing[k] as Metric<unknown>);
      (b.otherPlatforms ?? []).forEach((o) => {
        push(b, `${o.platform} rating`, "rating", o.rating as Metric<unknown>);
        push(b, `${o.platform} review count`, "reviewCount", o.reviewCount as Metric<unknown>);
      });
    }
  }
  return out;
}

function matrixRows(c: BenchmarkCase, asOf: string): MatrixRow[] {
  const ordered = [...c.businesses].sort((a, b) => (a.role === b.role ? 0 : a.role === "subject" ? -1 : 1));
  return ordered.map((b) => {
    const dates: string[] = [];
    const observers = new Set<string>();
    const cells = MATRIX_KEYS.map((k): MatrixCell => {
      const m = b.google[k] as Metric<unknown>;
      if (b.role === "competitor" && !COMPETITOR_KEYS.has(k) && m.value === null) return { text: "", status: "not_collected" };
      const status = statusOf(m, asOf);
      if (m.evidence?.observedAt) dates.push(m.evidence.observedAt);
      if (m.evidence?.observer) observers.add(m.evidence.observer);
      const text = m.value === null ? "n/a" : k.endsWith("Age") ? (AGE_BANDS.find((x) => x.key === m.value)?.short ?? String(m.value)) : fmtValue(k, m.value);
      return { text, status };
    });
    dates.sort();
    const first = dates[0] ? fmtShort(dates[0]) : "";
    const last = dates.length ? fmtShort(dates[dates.length - 1]) : "";
    const lastIso = dates[dates.length - 1];
    return { business: b.name, isSubject: b.role === "subject", cells, recorded: !last ? "Not recorded" : first === last ? last : `${first} to ${last}`, recordedAt: lastIso ? fmtDateTime(lastIso) : "Not recorded", observer: [...observers].join(", "), url: isHttpsUrl(b.listingUrl) ? b.listingUrl.trim() : "" };
  });
}

/** Folds the "We could not verify ..." lines into one sentence so the list stays short. */
function mergeUnverified(lines: string[]): string[] {
  const lead = "We could not verify ";
  const items = lines.filter((l) => l.startsWith(lead)).map((l) => l.slice(lead.length).replace(/\.$/, ""));
  const rest = lines.filter((l) => !l.startsWith(lead));
  if (!items.length) return rest;
  const joined = items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
  return [`${lead}${joined}.`, ...rest];
}

function summarise(c: BenchmarkCase, a: Analysis): string[] {
  const s = a.rows[0];
  const out: string[] = [];
  if (s.rating === null || s.reviewCount === null) return ["The core figures for this business could not be verified, so no comparison is offered."];
  const n = a.groupSize;
  out.push(`${a.subject.name} holds a ${s.rating.toFixed(1)}-star Google rating from ${s.reviewCount} reviews. Among the ${n} businesses compared, that places it ${ordinal(a.ratingRank!)} on rating and ${ordinal(a.countRank!)} on number of reviews.`);
  const gaps = a.opportunities.filter((o) => o.kind === "gap");
  if (gaps.length === 0) out.push("We found no gap that the evidence supports. The job is to hold the position: keep asking every customer, keep replying, and check the comparison again in three months.");
  else if (gaps.length === 1) out.push(`One thing stands out: ${lower(gaps[0].title)}.`);
  else out.push(`${gaps.length >= 3 ? "Three things stand out" : "Two things stand out"}: ${list(gaps.slice(0, 3).map((g) => lower(g.title)))}.`);
  if (gaps.length) out.push(`We would start with the first. ${gaps[0].action}`);
  return out;
}
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join("; ")}; and ${xs[xs.length - 1]}`);

/** Build everything the PDF prints. Pure: same case and date, same report. */
export function buildReport(c: BenchmarkCase, asOf: string): ReportModel {
  const a = analyse(c, asOf);
  const ready = readiness(c, asOf);
  const s = a.rows[0];
  const dates = c.businesses.flatMap((b) => Object.values(b.google).map((m) => (m as Metric<unknown>).evidence?.observedAt).filter(Boolean) as string[]).sort();
  const gaps = a.opportunities.filter((o) => o.kind === "gap");
  const top = (gaps.length >= 3 ? gaps : [...gaps, ...a.opportunities.filter((o) => o.kind === "strength")]).slice(0, 3);
  const g = a.subject.google;
  const val = <T,>(m: Metric<T>) => (statusOf(m, asOf) === "verified" ? m.value : null);
  const themes = verifiedThemes(a.subject.themes, asOf);
  // The strip is drawn from three counts. Each must be verified and a whole number inside the window, and they must agree.
  const w = PROTOCOL.recentWindow;
  const inWindow = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= w;
  const rl = val(g.recentLow);
  const rr = val(g.recentReplies);
  const ru = val(g.recentLowUnanswered);
  const recentOk = inWindow(rl) && inWindow(rr) && inWindow(ru) && ru <= rl && rr >= rl - ru;

  return {
    id: c.id,
    illustrative: Boolean(c.illustrative),
    draft: !ready.canIssue,
    preparedFor: a.subject.name,
    industry: c.request.industry,
    area: c.request.suburb,
    preparedOn: fmtDate(asOf),
    asOf,
    dataFrom: dates.length ? fmtDate(dates[0]) : "",
    dataTo: dates.length ? fmtDate(dates[dates.length - 1]) : "",
    verifiedBy: c.operator,
    searchQuery: c.searchQuery,
    keyFigures: [
      { label: "Google rating", value: s.rating === null ? "n/a" : s.rating.toFixed(1), note: a.ratingRank ? `${ordinal(a.ratingRank)} of ${a.groupSize} compared` : "" },
      { label: "Google reviews", value: s.reviewCount === null ? "n/a" : String(s.reviewCount), note: a.countRank ? `${ordinal(a.countRank)} of ${a.groupSize} compared` : "" },
      { label: "Newest review", value: s.newestAge ?? "n/a", note: s.newestAge ? "as displayed on the listing" : "not verified" },
    ],
    summary: summarise(c, a),
    operatorNote: (c.operatorNote ?? "").trim(),
    rows: a.rows,
    ratingMedian: a.ratingMedian,
    countMedian: a.countMedian,
    repliesMedian: a.repliesMedian,
    opportunities: top,
    opportunitiesNote: gaps.length >= 3 ? "" : gaps.length === 0 ? "The evidence does not support any significant gap. What follows are strengths worth protecting." : `The evidence supports ${gaps.length === 1 ? "one significant gap" : "two significant gaps"}. We have not padded the list.`,
    recommendations: recommend(a.opportunities).slice(0, 5),
    findings: a.opportunities,
    // The strip needs all three counts. With any one missing it is left out, never drawn with zeros.
    recent: recentOk ? { low: rl, lowUnanswered: ru, replies: rr, window: w } : null,
    themes: themes ? { reviewsRead: themes.reviewsRead, praise: themes.praise, complaints: themes.complaints } : null,
    otherPlatforms: (a.subject.otherPlatforms ?? []).filter((o) => statusOf(o.rating, asOf) === "verified").map((o) => ({ platform: o.platform, rating: o.rating.value!.toFixed(1), reviews: o.reviewCount.value === null ? "n/a" : String(o.reviewCount.value) })),
    notAssessed: mergeUnverified(a.notAssessed),
    evidence: evidenceRows(c, asOf),
    matrix: matrixRows(c, asOf),
    extras: evidenceRows(c, asOf).filter((e) => !Object.values(GOOGLE_LABELS).includes(e.metric)),
    competitorNotes: c.businesses.filter((b) => b.role === "competitor").map((b) => ({ name: b.name, reason: b.selection?.reason ?? "" })),
    flagsOpen: [...ready.blocks, ...ready.openWarnings],
    protocolVersion: PROTOCOL.version,
  };
}

/**
 * Independent check that every figure printed in generated prose exists in
 * the verified evidence. Returns the offending figures; empty means clean.
 */
export function verifyReport(r: ReportModel): { sentence: string; figure: string }[] {
  const allowed = new Set<string>(["3", "10", String(PROTOCOL.recentWindow)]);
  for (const e of r.evidence) if (e.status === "verified") for (const t of e.value.match(/\d+(?:\.\d+)?/g) ?? []) allowed.add(t);
  for (const row of r.rows) {
    if (row.rating !== null) allowed.add(row.rating.toFixed(1));
    if (row.reviewCount !== null) allowed.add(String(row.reviewCount));
  }
  if (r.ratingMedian !== null) allowed.add(r.ratingMedian.toFixed(1));
  if (r.countMedian !== null) allowed.add(fmtHalf(r.countMedian));
  if (r.repliesMedian !== null) allowed.add(fmtHalf(r.repliesMedian));
  const n = r.rows.length;
  for (let i = 1; i <= n; i++) allowed.add(String(i));
  allowed.add(String(n - 1));
  if (r.themes) allowed.add(String(r.themes.reviewsRead));
  if (r.rows[0].rating !== null && r.ratingMedian !== null) allowed.add(Math.abs(Math.round((r.rows[0].rating - r.ratingMedian) * 10) / 10).toFixed(1));
  const bad: { sentence: string; figure: string }[] = [];

  // Free text typed by the operator is printed as written, so it may not carry a numeral or a percentage at all.
  const numeral = /[\p{N}%][\p{N}.,%]*/gu;
  for (const text of [r.operatorNote, r.verifiedBy, ...(r.themes ? [...r.themes.praise, ...r.themes.complaints] : [])]) {
    for (const m of text.normalize("NFKC").match(numeral) ?? []) bad.push({ sentence: text, figure: m });
  }

  // Generated prose. Names are taken out first: "Corella 24-Hour Plumbing" is a name, not a claim.
  const names = [...r.matrix.map((m) => m.business), ...r.otherPlatforms.map((o) => o.platform)].filter((x) => x.trim()).sort((x, y) => y.length - x.length);
  const prose = [...r.summary, ...r.findings.flatMap((o) => [o.title, o.finding, o.why, o.action, o.because ?? ""]), ...r.recommendations.flatMap((x) => [x.title, x.detail, ...x.because]), r.opportunitiesNote];
  const ordinalRe = /\b\d+(?:st|nd|rd|th)\b/g;
  for (const raw of prose) {
    let sentence = raw.normalize("NFKC");
    for (const name of names) sentence = sentence.split(name.normalize("NFKC")).join(" ");
    // Ordinals are only legitimate for a position within the group compared.
    for (const m of sentence.match(ordinalRe) ?? []) {
      const k = parseInt(m, 10);
      if (m === "10th" || (k >= 1 && k <= n && ordinal(k) === m)) continue;
      bad.push({ sentence: raw, figure: m });
    }
    const cleaned = sentence.replace(ordinalRe, "").replace(/3 stars/g, "");
    // A figure is read whole, with any separators and percent sign, so "41,212" and "97%" are not mistaken for 41 and 97.
    for (const t of cleaned.match(/\p{N}+(?:[.,]\p{N}+)*%?/gu) ?? []) if (!allowed.has(t)) bad.push({ sentence: raw, figure: t });
  }
  return bad;
}
