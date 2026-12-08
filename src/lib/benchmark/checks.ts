import { PROTOCOL, isFutureDated, isVerified, statusOf } from "./protocol";
import type { BenchmarkCase, BusinessRecord, Flag, Metric } from "./types";

const metricEntries = (b: BusinessRecord): [string, Metric<unknown>][] => [
  ...(Object.entries(b.google) as [string, Metric<unknown>][]).map(([k, m]) => [`google.${k}`, m] as [string, Metric<unknown>]),
  ...(b.listing ? (Object.entries(b.listing) as [string, Metric<unknown>][]).map(([k, m]) => [`listing.${k}`, m] as [string, Metric<unknown>]) : []),
  ...(b.otherPlatforms ?? []).flatMap((o, i) => [
    [`other.${i}.rating`, o.rating as Metric<unknown>] as [string, Metric<unknown>],
    [`other.${i}.reviewCount`, o.reviewCount as Metric<unknown>] as [string, Metric<unknown>],
  ]),
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Consistency and completeness checks. "block" stops a report being issued.
 * "warn" must be read and acknowledged by the operator. "info" is advisory.
 */
export function runChecks(c: BenchmarkCase, asOf: string): Flag[] {
  const flags: Flag[] = [];
  const add = (f: Flag) => flags.push(f);
  const subjects = c.businesses.filter((b) => b.role === "subject");
  const competitors = c.businesses.filter((b) => b.role === "competitor");

  if (subjects.length !== 1) add({ id: "subject.count", severity: "block", message: `A benchmark needs exactly one subject business; found ${subjects.length}.`, fix: "Add or remove businesses so that one is marked as the subject." });
  if (!c.operator.trim()) add({ id: "operator.missing", severity: "block", message: "No operator name. Every figure must be attributable to the person who checked it.", fix: "Enter your name in the case details." });
  if (!c.searchQuery.trim() && competitors.length) add({ id: "search.missing", severity: "block", message: "The search used to choose competitors is not recorded.", fix: 'Record the exact search, for example "plumber Marrickville".' });

  for (const b of c.businesses) {
    const who = b.name || "(unnamed business)";
    if (!b.name.trim()) add({ id: `${b.id}.name`, severity: "block", businessId: b.id, message: "A business has no name.", fix: "Type the name exactly as it appears on the listing." });
    if (!b.identity.confirmed) add({ id: `${b.id}.identity`, severity: "block", businessId: b.id, message: `${who}: identity not confirmed.`, fix: "Open the listing and confirm it is the right business, then tick the confirmation." });
    if (!b.listingUrl.trim()) add({ id: `${b.id}.url`, severity: "block", businessId: b.id, message: `${who}: no link to the listing the figures were read from.`, fix: "Paste the Google Maps link for this listing." });
    if (b.role === "competitor" && !b.selection?.reason?.trim()) add({ id: `${b.id}.selection`, severity: "warn", businessId: b.id, message: `${who}: no reason recorded for choosing this competitor.`, fix: "Record why it is comparable, for example position in the search results." });

    for (const [key, m] of metricEntries(b)) {
      if (m.value === null || m.value === undefined) continue;
      const ev = m.evidence;
      if (!ev || !ev.url || !ev.observedAt || !ev.observer) {
        add({ id: `${b.id}.${key}.evidence`, severity: "block", businessId: b.id, message: `${who}: ${key} has a value but incomplete evidence.`, fix: "Record where it was seen, when and by whom, or clear the value." });
        continue;
      }
      if (isFutureDated(ev.observedAt, asOf)) add({ id: `${b.id}.${key}.future`, severity: "block", businessId: b.id, message: `${who}: ${key} is dated in the future.`, fix: "Correct the observation date." });
      if (statusOf(m, asOf) === "stale") add({ id: `${b.id}.${key}.stale`, severity: key === "google.rating" || key === "google.reviewCount" ? "block" : "warn", businessId: b.id, message: `${who}: ${key} was observed more than ${PROTOCOL.freshDays} days ago.`, fix: "Re-check the listing and record today's figure." });
    }

    const g = b.google;
    const r = g.rating.value;
    const n = g.reviewCount.value;
    if (r !== null && (typeof r !== "number" || !Number.isFinite(r) || r < 1 || r > 5 || Math.abs(Math.round(r * 10) - r * 10) > 1e-9)) add({ id: `${b.id}.rating.range`, severity: "block", businessId: b.id, message: `${who}: rating ${r} is not a valid Google rating.`, fix: "Enter the rating exactly as displayed, between 1.0 and 5.0 with one decimal." });
    if (n !== null && (typeof n !== "number" || !Number.isInteger(n) || n < 0)) add({ id: `${b.id}.count.range`, severity: "block", businessId: b.id, message: `${who}: review count ${n} is not a whole number.`, fix: "Enter the count exactly as displayed." });
    if (r !== null && n === 0) add({ id: `${b.id}.rating.nocount`, severity: "block", businessId: b.id, message: `${who}: a rating is recorded with zero reviews.`, fix: "Re-check both figures." });
    if (r !== null && n === null) add({ id: `${b.id}.count.missing`, severity: "block", businessId: b.id, message: `${who}: rating recorded without a review count.`, fix: "Record the review count shown beside the rating." });

    const w = PROTOCOL.recentWindow;
    const low = g.recentLow.value;
    const rep = g.recentReplies.value;
    const lowUn = g.recentLowUnanswered.value;
    const cap = n !== null ? Math.min(w, n) : w;
    for (const [label, v] of [["low reviews", low], ["owner replies", rep], ["unanswered low reviews", lowUn]] as const) {
      if (v !== null && (!Number.isInteger(v) || v < 0 || v > cap)) add({ id: `${b.id}.recent.${label}`, severity: "block", businessId: b.id, message: `${who}: ${v} ${label} cannot be right for a window of ${cap} reviews.`, fix: `Re-count the ${w} newest reviews.` });
    }
    if (low !== null && lowUn !== null && lowUn > low) add({ id: `${b.id}.recent.lowun`, severity: "block", businessId: b.id, message: `${who}: more unanswered low reviews (${lowUn}) than low reviews (${low}).`, fix: "Re-count." });
    if (low !== null && rep !== null && lowUn !== null && rep < low - lowUn) add({ id: `${b.id}.recent.replies`, severity: "block", businessId: b.id, message: `${who}: ${low - lowUn} low reviews are recorded as answered but only ${rep} replies were counted.`, fix: "Re-count the owner replies." });
    if (n !== null && n > 0 && n < 10 && b.role === "competitor") add({ id: `${b.id}.count.small`, severity: "warn", businessId: b.id, message: `${who}: only ${n} reviews. A rating built on so few is a weak comparison.`, fix: "Consider a more established competitor, or acknowledge." });

    if (b.role === "subject") {
      const gv = isVerified(g.rating, asOf) ? r : null;
      (b.otherPlatforms ?? []).forEach((o, i) => {
        const ov = o.rating.value;
        if (gv !== null && ov !== null && Math.abs(gv - ov) >= 0.5) add({ id: `${b.id}.other.${i}.conflict`, severity: "info", businessId: b.id, message: `${who}: ${o.platform} shows ${ov.toFixed(1)} against ${gv.toFixed(1)} on Google.`, fix: "Reported as a finding. Confirm both figures are current." });
      });
      if (b.themes && b.themes.complaints.length && b.themes.reviewsRead < PROTOCOL.minReviewsForThemes) add({ id: `${b.id}.themes.few`, severity: "warn", businessId: b.id, message: `Complaint themes are based on ${b.themes.reviewsRead} reviews read; fewer than ${PROTOCOL.minReviewsForThemes} is too few to call a theme.`, fix: "Read more reviews or remove the themes." });
    }
  }

  // Duplicates
  const seen = new Map<string, string>();
  for (const b of c.businesses) {
    for (const k of [b.placeId ? `pid:${b.placeId}` : "", b.listingUrl ? `url:${b.listingUrl.trim()}` : "", `name:${norm(b.name)}|${norm(b.suburb)}`]) {
      if (!k || k === "name:|") continue;
      if (seen.has(k) && seen.get(k) !== b.id) add({ id: `${b.id}.duplicate`, severity: "block", businessId: b.id, message: `${b.name} appears twice in this benchmark.`, fix: "Remove the duplicate." });
      seen.set(k, b.id);
    }
  }

  // Completeness
  const subject = subjects[0];
  if (subject) {
    if (!isVerified(subject.google.rating, asOf) || !isVerified(subject.google.reviewCount, asOf)) add({ id: "subject.core", severity: "block", businessId: subject.id, message: "The subject's rating and review count are not verified.", fix: "Open the listing and record both figures today." });
  }
  const usable = competitors.filter((b) => b.identity.confirmed && isVerified(b.google.rating, asOf) && isVerified(b.google.reviewCount, asOf));
  if (usable.length < PROTOCOL.minCompetitors) add({ id: "competitors.min", severity: "block", message: `Only ${usable.length} competitor${usable.length === 1 ? "" : "s"} with a verified rating and review count; ${PROTOCOL.minCompetitors} are needed for a fair comparison.`, fix: "Verify more competitors." });
  if (competitors.length > PROTOCOL.maxCompetitors) add({ id: "competitors.max", severity: "warn", message: `${competitors.length} competitors; the report is designed for up to ${PROTOCOL.maxCompetitors}.`, fix: "Remove the least relevant." });

  // Operator note: any figure in free text must match a verified figure in the case.
  if (c.operatorNote?.trim()) {
    const allowed = new Set<string>();
    for (const b of c.businesses) for (const [, m] of metricEntries(b)) if (typeof m.value === "number" && isVerified(m, asOf)) { allowed.add(String(m.value)); allowed.add((m.value as number).toFixed(1)); }
    const stray = (c.operatorNote.match(/\d+(?:\.\d+)?/g) ?? []).filter((t) => !allowed.has(t));
    if (stray.length) add({ id: "note.numbers", severity: "block", message: `Your note contains figures that are not in the verified data: ${[...new Set(stray)].join(", ")}.`, fix: "Remove them or write them in words. Every figure in the report must come from the evidence." });
  }

  return flags;
}

export function readiness(c: BenchmarkCase, asOf: string) {
  const flags = runChecks(c, asOf);
  const blocks = flags.filter((f) => f.severity === "block");
  const openWarnings = flags.filter((f) => f.severity === "warn" && !c.acknowledged.includes(f.id));
  return { flags, blocks, openWarnings, canIssue: blocks.length === 0 && openWarnings.length === 0 };
}
