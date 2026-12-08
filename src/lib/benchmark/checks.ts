import { PROTOCOL, ageBand, evidenceComplete, isFutureDated, isHttpsUrl, isVerified, statusOf, verifiedThemes } from "./protocol";
import { GOOGLE_KEYS, LISTING_KEYS, type BenchmarkCase, type BusinessRecord, type Flag, type Metric } from "./types";

type Entry = [string, Metric<unknown>];

/** Every metric a business may carry, from fixed key lists. A key that is not on a list is never read. */
const metricEntries = (b: BusinessRecord): Entry[] => {
  const out: Entry[] = [];
  const g = (b.google ?? {}) as unknown as Record<string, Metric<unknown> | undefined>;
  for (const k of GOOGLE_KEYS) if (g[k]) out.push([`google.${k}`, g[k]!]);
  const l = b.listing as unknown as Record<string, Metric<unknown> | undefined> | undefined;
  if (l) for (const k of LISTING_KEYS) if (l[k]) out.push([`listing.${k}`, l[k]!]);
  (b.otherPlatforms ?? []).forEach((o, i) => {
    out.push([`other.${i}.rating`, o.rating as Metric<unknown>]);
    out.push([`other.${i}.reviewCount`, o.reviewCount as Metric<unknown>]);
  });
  return out;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const validRating = (r: unknown): r is number => typeof r === "number" && Number.isFinite(r) && r >= 1 && r <= 5 && Math.abs(Math.round(r * 10) - r * 10) < 1e-9;
const validCount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= PROTOCOL.maxReviewCount;

/** Any numeral in any script, or a percent sign. Free text that is printed in the report may not carry one. */
const HAS_FIGURE = /[\p{N}%]/u;
/** Quantities written out, which the figure check cannot weigh against the evidence. */
const NUMBER_WORDS =
  /\b(zero|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|dozen|half|double|twice|triple|percent|per cent)\b/i;
/** Words that turn a business name into a claim about its reviews. */
const CLAIM_WORDS = /\b(stars?|reviews?|rated|ratings?|fake|ranked|awards?)\b|%/i;

export const hasFigure = (s: string) => HAS_FIGURE.test(s.normalize("NFKC"));

/**
 * Consistency and completeness checks. "block" stops a report being issued.
 * "warn" must be read and acknowledged by the operator. "info" is advisory.
 */
export function runChecks(c: BenchmarkCase, asOf: string): Flag[] {
  const flags: Flag[] = [];
  const add = (f: Flag) => flags.push(f);
  const subjects = c.businesses.filter((b) => b.role === "subject");
  const competitors = c.businesses.filter((b) => b.role === "competitor");
  const operator = c.operator.trim();

  if (subjects.length !== 1) add({ id: "subject.count", severity: "block", message: `A benchmark needs exactly one subject business; found ${subjects.length}.`, fix: "Add or remove businesses so that one is marked as the subject." });
  if (!operator) add({ id: "operator.missing", severity: "block", message: "No operator name. Every figure must be attributable to the person who checked it.", fix: "Enter your name in the case details." });
  else if (hasFigure(operator)) add({ id: "operator.figures", severity: "block", message: "The operator name contains figures. It is printed on every page.", fix: "Enter your name only." });
  if (!c.searchQuery.trim() && competitors.length) add({ id: "search.missing", severity: "block", message: "The search used to choose competitors is not recorded.", fix: 'Record the exact search, for example "plumber Marrickville".' });

  // Each record needs its own id, or the checks below cannot tell two businesses apart.
  const ids = new Set<string>();
  c.businesses.forEach((b, i) => {
    if (ids.has(b.id)) add({ id: `business.${i}.id`, severity: "block", businessId: b.id, message: `${b.name || "A business"} shares its record id with another business in this case.`, fix: "Remove the repeated business and add it again." });
    ids.add(b.id);
  });

  for (const b of c.businesses) {
    const who = b.name || "(unnamed business)";
    if (!b.name.trim()) add({ id: `${b.id}.name`, severity: "block", businessId: b.id, message: "A business has no name.", fix: "Type the name exactly as it appears on the listing." });
    else if (CLAIM_WORDS.test(b.name)) add({ id: `${b.id}.name.claim`, severity: "warn", businessId: b.id, message: `${who}: the name contains a word that reads as a claim about reviews.`, fix: "Confirm this is the name exactly as the listing shows it, with nothing added." });
    if (!b.identity.confirmed) add({ id: `${b.id}.identity`, severity: "block", businessId: b.id, message: `${who}: identity not confirmed.`, fix: "Open the listing and confirm it is the right business, then tick the confirmation." });
    if (!b.listingUrl.trim()) add({ id: `${b.id}.url`, severity: "block", businessId: b.id, message: `${who}: no link to the listing the figures were read from.`, fix: "Paste the Google Maps link for this listing." });
    else if (!isHttpsUrl(b.listingUrl)) add({ id: `${b.id}.url.scheme`, severity: "block", businessId: b.id, message: `${who}: the listing link is not a web address starting with https://.`, fix: "Paste the link from the browser's address bar." });
    if (b.role === "competitor" && !b.selection?.reason?.trim()) add({ id: `${b.id}.selection`, severity: "warn", businessId: b.id, message: `${who}: no reason recorded for choosing this competitor.`, fix: "Record why it is comparable, for example position in the search results." });

    for (const section of ["google", "listing"] as const) {
      const allowed: readonly string[] = section === "google" ? GOOGLE_KEYS : LISTING_KEYS;
      const extra = Object.keys((b[section] ?? {}) as object).filter((k) => !allowed.includes(k));
      if (extra.length) add({ id: `${b.id}.${section}.unknown`, severity: "block", businessId: b.id, message: `${who}: the case file carries ${extra.length === 1 ? "an item" : "items"} this system does not record.`, fix: "Re-enter the business through the workspace. Nothing unrecognised is ever printed." });
    }

    for (const [key, m] of metricEntries(b)) {
      if (m.value === null || m.value === undefined) continue;
      const ev = m.evidence;
      if (!evidenceComplete(ev)) {
        add({ id: `${b.id}.${key}.evidence`, severity: "block", businessId: b.id, message: `${who}: ${key} has a value but incomplete evidence.`, fix: "Record the source, the https link, when it was seen and by whom, or clear the value." });
        continue;
      }
      if (isFutureDated(ev.observedAt, asOf)) add({ id: `${b.id}.${key}.future`, severity: "block", businessId: b.id, message: `${who}: ${key} is dated in the future.`, fix: "Correct the observation date." });
      if (statusOf(m, asOf) === "stale") add({ id: `${b.id}.${key}.stale`, severity: key === "google.rating" || key === "google.reviewCount" ? "block" : "warn", businessId: b.id, message: `${who}: ${key} was observed more than ${PROTOCOL.freshDays} days ago.`, fix: "Re-check the listing and record today's figure." });
      // The report says who checked the figures and where. Both statements must be true of every figure.
      if (key.startsWith("google.") && ev.method === "operator_observed" && ev.source.trim() !== PROTOCOL.googleSource) add({ id: `${b.id}.${key}.source`, severity: "block", businessId: b.id, message: `${who}: ${key} is recorded from "${ev.source.trim()}", not from the public Google listing.`, fix: "Read the figure on the Google listing itself and record it again." });
      if (operator && ev.observer.trim() !== operator) add({ id: `${b.id}.${key}.observer`, severity: "warn", businessId: b.id, message: `${who}: ${key} was recorded by ${ev.observer.trim()}, but the report names ${operator} as the person who checked it.`, fix: "Re-check the figure yourself, or acknowledge that someone else read it." });
    }

    const g = b.google;
    const r = g.rating.value;
    const n = g.reviewCount.value;
    if (r !== null && !validRating(r)) add({ id: `${b.id}.rating.range`, severity: "block", businessId: b.id, message: `${who}: rating ${r} is not a valid Google rating.`, fix: "Enter the rating exactly as displayed, between 1.0 and 5.0 with one decimal." });
    if (n !== null && !validCount(n)) add({ id: `${b.id}.count.range`, severity: "block", businessId: b.id, message: `${who}: review count ${n} is not a believable whole number.`, fix: "Enter the count exactly as displayed." });
    if (r !== null && n === 0) add({ id: `${b.id}.rating.nocount`, severity: "block", businessId: b.id, message: `${who}: a rating is recorded with zero reviews.`, fix: "Re-check both figures." });
    if (r !== null && n === null) add({ id: `${b.id}.count.missing`, severity: "block", businessId: b.id, message: `${who}: rating recorded without a review count.`, fix: "Record the review count shown beside the rating." });

    const w = PROTOCOL.recentWindow;
    const low = g.recentLow.value;
    const rep = g.recentReplies.value;
    const lowUn = g.recentLowUnanswered.value;
    const cap = typeof n === "number" && n >= 0 ? Math.min(w, n) : w;
    for (const [label, v] of [["low reviews", low], ["owner replies", rep], ["unanswered low reviews", lowUn]] as const) {
      if (v !== null && (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > cap)) add({ id: `${b.id}.recent.${label}`, severity: "block", businessId: b.id, message: `${who}: ${v} ${label} cannot be right for a window of ${cap} reviews.`, fix: `Re-count the ${w} newest reviews.` });
    }
    if (low !== null && lowUn !== null && lowUn > low) add({ id: `${b.id}.recent.lowun`, severity: "block", businessId: b.id, message: `${who}: more unanswered low reviews (${lowUn}) than low reviews (${low}).`, fix: "Re-count." });
    if (low !== null && rep !== null && lowUn !== null && rep < low - lowUn) add({ id: `${b.id}.recent.replies`, severity: "block", businessId: b.id, message: `${who}: ${low - lowUn} low ${low - lowUn === 1 ? "review is" : "reviews are"} recorded as answered but only ${rep} ${rep === 1 ? "reply was" : "replies were"} counted.`, fix: "Re-count the owner replies." });
    if (typeof n === "number" && n > 0 && n < 10 && b.role === "competitor") add({ id: `${b.id}.count.small`, severity: "warn", businessId: b.id, message: `${who}: only ${n} reviews. A rating built on so few is a weak comparison.`, fix: "Consider a more established competitor, or acknowledge." });

    // The two review ages must agree with each other and with the count.
    const newest = ageBand(g.newestReviewAge.value);
    const tenth = ageBand(g.tenthReviewAge.value);
    if (newest && tenth && newest.midDays > tenth.midDays) add({ id: `${b.id}.age.order`, severity: "block", businessId: b.id, message: `${who}: the newest review is recorded as older than the 10th newest.`, fix: "Sort the reviews by newest and read both ages again." });
    if (tenth && typeof n === "number" && n < 10) add({ id: `${b.id}.age.tenth`, severity: "block", businessId: b.id, message: `${who}: an age is recorded for the 10th newest review, but the listing has ${n} reviews.`, fix: "Clear the 10th-review age or correct the count." });

    (b.otherPlatforms ?? []).forEach((o, i) => {
      const where = o.platform?.trim() || "another platform";
      if (!o.platform?.trim()) add({ id: `${b.id}.other.${i}.name`, severity: "block", businessId: b.id, message: `${who}: a platform has no name.`, fix: "Name the platform, for example ProductReview." });
      else if (hasFigure(o.platform)) add({ id: `${b.id}.other.${i}.name`, severity: "block", businessId: b.id, message: `${who}: the platform name "${o.platform}" contains figures.`, fix: "Enter the platform's name only." });
      if (o.rating.value !== null && !validRating(o.rating.value)) add({ id: `${b.id}.other.${i}.rating.range`, severity: "block", businessId: b.id, message: `${who}: ${where} rating ${o.rating.value} is not a rating between 1.0 and 5.0 with one decimal.`, fix: "Enter the rating exactly as displayed, or clear it." });
      if (o.reviewCount.value !== null && !validCount(o.reviewCount.value)) add({ id: `${b.id}.other.${i}.count.range`, severity: "block", businessId: b.id, message: `${who}: ${where} review count ${o.reviewCount.value} is not a believable whole number.`, fix: "Enter the count exactly as displayed, or clear it." });
    });

    if (b.role === "subject") {
      const gv = isVerified(g.rating, asOf) && validRating(r) ? r : null;
      (b.otherPlatforms ?? []).forEach((o, i) => {
        const ov = o.rating.value;
        if (gv !== null && validRating(ov) && Math.abs(gv - ov) >= 0.5) add({ id: `${b.id}.other.${i}.conflict`, severity: "info", businessId: b.id, message: `${who}: ${o.platform} shows ${ov.toFixed(1)} against ${gv.toFixed(1)} on Google.`, fix: "Reported as a finding. Confirm both figures are current." });
      });
      const t = b.themes;
      if (t && (t.praise.length || t.complaints.length || t.reviewsRead > 0)) {
        if (!Number.isInteger(t.reviewsRead) || t.reviewsRead < 0 || t.reviewsRead > PROTOCOL.maxReviewsRead || (typeof n === "number" && t.reviewsRead > n)) add({ id: `${b.id}.themes.count`, severity: "block", businessId: b.id, message: `The number of reviews read (${t.reviewsRead}) cannot be right.`, fix: `Enter how many reviews you read in full, up to ${PROTOCOL.maxReviewsRead} and no more than the listing has.` });
        else if (t.reviewsRead < PROTOCOL.minReviewsForThemes) add({ id: `${b.id}.themes.few`, severity: "warn", businessId: b.id, message: `Themes are based on ${t.reviewsRead} reviews read; fewer than ${PROTOCOL.minReviewsForThemes} is too few to call a theme, so they are left out of the report.`, fix: "Read more reviews or remove the themes." });
        else if (!verifiedThemes(t, asOf)) add({ id: `${b.id}.themes.evidence`, severity: "block", businessId: b.id, message: "The review themes have no complete, current evidence: where the reviews were read, when and by whom.", fix: "Read the reviews again today and save the themes, or remove them." });
        const withFigures = [...t.praise, ...t.complaints].filter(hasFigure);
        if (withFigures.length) add({ id: `${b.id}.themes.figures`, severity: "block", businessId: b.id, message: "A review theme contains a figure. Themes are printed in the report, and every figure there must come from the evidence.", fix: "Describe the theme in words, with no numbers." });
      }
    }
  }

  // Duplicates: the same listing, place or name-and-suburb on two different records.
  const seen = new Map<string, number>();
  c.businesses.forEach((b, i) => {
    for (const k of [b.placeId ? `pid:${b.placeId}` : "", b.listingUrl ? `url:${b.listingUrl.trim()}` : "", `name:${norm(b.name)}|${norm(b.suburb)}`]) {
      if (!k || k === "name:|") continue;
      if (seen.has(k) && seen.get(k) !== i) add({ id: `${b.id}.duplicate`, severity: "block", businessId: b.id, message: `${b.name} appears twice in this benchmark.`, fix: "Remove the duplicate." });
      else seen.set(k, i);
    }
  });

  // Selection: the report says the competitors were taken in the order Google showed them.
  const positions = competitors.map((b) => b.selection?.position).filter((p): p is number => typeof p === "number");
  if (positions.some((p) => !Number.isInteger(p) || p < 1 || p > 60) || new Set(positions).size !== positions.length) add({ id: "selection.positions", severity: "warn", message: "The competitors' positions in the search results are not distinct whole numbers from 1 upward.", fix: "Record the position at which each competitor appeared in the search." });

  // Completeness
  const subject = subjects[0];
  if (subject) {
    if (!isVerified(subject.google.rating, asOf) || !isVerified(subject.google.reviewCount, asOf)) add({ id: "subject.core", severity: "block", businessId: subject.id, message: "The subject's rating and review count are not verified.", fix: "Open the listing and record both figures today." });
  }
  const usable = competitors.filter((b) => b.identity.confirmed && isVerified(b.google.rating, asOf) && isVerified(b.google.reviewCount, asOf));
  if (usable.length < PROTOCOL.minCompetitors) add({ id: "competitors.min", severity: "block", message: `Only ${usable.length} competitor${usable.length === 1 ? "" : "s"} with a verified rating and review count; ${PROTOCOL.minCompetitors} are needed for a fair comparison.`, fix: "Verify more competitors." });
  if (competitors.length > PROTOCOL.maxCompetitors) add({ id: "competitors.max", severity: "block", message: `${competitors.length} competitors; the report holds up to ${PROTOCOL.maxCompetitors}.`, fix: "Remove the least relevant." });

  // Operator note: printed on page one in the operator's own words, so it may not carry a figure at all.
  const note = c.operatorNote?.trim();
  if (note) {
    if (hasFigure(note)) add({ id: "note.numbers", severity: "block", message: "Your note contains a figure or a percentage. The report already prints every verified figure with its source.", fix: "Remove the numbers from the note. Say what you saw in plain words and let the report carry the figures." });
    else if (NUMBER_WORDS.test(note)) add({ id: "note.quantities", severity: "warn", message: "Your note mentions a quantity in words. The report cannot check words against the evidence.", fix: "Re-read the note against the figures on the last page, then acknowledge, or reword it." });
  }

  return flags;
}

export function readiness(c: BenchmarkCase, asOf: string) {
  const flags = runChecks(c, asOf);
  const blocks = flags.filter((f) => f.severity === "block");
  const openWarnings = flags.filter((f) => f.severity === "warn" && !c.acknowledged.includes(f.id));
  return { flags, blocks, openWarnings, canIssue: blocks.length === 0 && openWarnings.length === 0 };
}
