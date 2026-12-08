import { PROTOCOL, ageBand, verified, verifiedThemes } from "./protocol";
import type { BenchmarkCase, BusinessRecord } from "./types";

export interface Row {
  id: string;
  name: string;
  suburb: string;
  isSubject: boolean;
  rating: number | null;
  reviewCount: number | null;
  newestAge: string | null; // short label
  newestMidDays: number | null;
  replies: number | null; // of the 10 most recent
}

/** A case that cannot be analysed at all. The message is safe to show to the operator. */
export class BenchmarkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BenchmarkError";
  }
}

export interface Opportunity {
  id: string;
  title: string;
  /** What we saw, with the figures. */
  finding: string;
  /** Why it is worth attention, without promising an outcome. */
  why: string;
  /** What we would do. */
  action: string;
  effort: "An afternoon" | "A week" | "Ongoing";
  when: "This week" | "This month" | "Ongoing";
  priority: number;
  /** The finding in a few words with its figures, for the "because" line of a recommendation. */
  because?: string;
  /** Metric references that support the finding. */
  refs: string[];
  kind: "gap" | "strength";
}

export interface Analysis {
  subject: BusinessRecord;
  rows: Row[]; // subject first, then competitors in selection order
  comparators: number;
  ratingMedian: number | null;
  countMedian: number | null;
  /** Median owner replies in the last 10 among competitors checked (needs at least two). */
  repliesMedian: number | null;
  ratingRank: number | null; // 1 = best
  countRank: number | null;
  groupSize: number;
  ratingGap: number | null; // subject minus median
  volumeShare: number | null; // subject / median
  opportunities: Opportunity[];
  notAssessed: string[];
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
/** Half-up to one decimal, computed from hundredths so that 4.85 becomes 4.9 on every platform. */
const round1 = (n: number) => Math.round(Math.round(n * 100) / 10) / 10;
const ord = (n: number) => (["", "1st", "2nd", "3rd"][n] ?? `${n}th`);
export const ordinal = ord;
export const fmtHalf = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Turns verified figures into comparisons and evidence-backed opportunities.
 * Every rule reads through `verified()`, so a missing or stale figure can
 * silence a finding but can never create one.
 */
export function analyse(c: BenchmarkCase, asOf: string): Analysis {
  const subjects = c.businesses.filter((b) => b.role === "subject");
  if (subjects.length !== 1) throw new BenchmarkError(`A benchmark needs exactly one subject business; this case has ${subjects.length}.`);
  const subject = subjects[0];
  const comps = c.businesses.filter((b) => b.role === "competitor" && b.identity.confirmed && verified(b.google.rating, asOf) !== null && verified(b.google.reviewCount, asOf) !== null);
  const v = <T,>(b: BusinessRecord, k: keyof BusinessRecord["google"]) => verified(b.google[k] as never, asOf) as T | null;

  const toRow = (b: BusinessRecord): Row => {
    const band = ageBand(v(b, "newestReviewAge"));
    return { id: b.id, name: b.name, suburb: b.suburb, isSubject: b.role === "subject", rating: v(b, "rating"), reviewCount: v(b, "reviewCount"), newestAge: band?.short ?? null, newestMidDays: band?.midDays ?? null, replies: v(b, "recentReplies") };
  };
  const rows = [toRow(subject), ...comps.map(toRow)];
  const sRating = rows[0].rating;
  const sCount = rows[0].reviewCount;
  const cRatings = comps.map((b) => v<number>(b, "rating")!).filter((x) => x !== null);
  const cCounts = comps.map((b) => v<number>(b, "reviewCount")!).filter((x) => x !== null);
  /** The exact middle rating. Used only to decide whether a gap exists. */
  const exactMedian = median(cRatings);
  /** The middle rating as printed, one decimal. Every sentence and the chart use this one value. */
  const ratingMedian = exactMedian === null ? null : round1(exactMedian);
  const countMedian = median(cCounts);
  const rank = (mine: number | null, others: number[]) => (mine === null ? null : 1 + others.filter((o) => o > mine).length);
  const ratingRank = rank(sRating, cRatings);
  const countRank = rank(sCount, cCounts);
  const groupSize = rows.length;
  // The gap is taken from the median as it is printed, so the two can never disagree.
  const ratingGap = sRating !== null && ratingMedian !== null ? round1(sRating - ratingMedian) : null;
  // Whether there is a gap at all is decided on the exact median, in twentieths of a star, so that
  // rounding the median up for display can never create a gap the figures do not support.
  const exactShortfall20 = sRating !== null && exactMedian !== null ? Math.round(exactMedian * 20) - Math.round(sRating * 20) : null;
  const hasRatingGap = exactShortfall20 !== null && exactShortfall20 >= Math.round(PROTOCOL.ratingGap * 20);
  const volumeShare = sCount !== null && countMedian ? sCount / countMedian : null;

  const opps: Opportunity[] = [];
  const w = PROTOCOL.recentWindow;
  const low = v<number>(subject, "recentLow");
  const lowUn = v<number>(subject, "recentLowUnanswered");
  const replies = v<number>(subject, "recentReplies");
  const newest = ageBand(v(subject, "newestReviewAge"));
  const tenth = ageBand(v(subject, "tenthReviewAge"));
  const themes = verifiedThemes(subject.themes, asOf);
  const compReplies = comps.map((b) => v<number>(b, "recentReplies")).filter((x): x is number => x !== null);
  const compReplyMedian = compReplies.length >= 2 ? median(compReplies) : null;
  const compNewest = comps.map((b) => ageBand(v(b, "newestReviewAge"))).filter((x): x is NonNullable<typeof x> => x !== null);

  if (lowUn !== null && low !== null && lowUn >= 1) {
    opps.push({
      id: "unanswered_low", kind: "gap", priority: 95, effort: "An afternoon", when: "This week", refs: ["subject.google.recentLow", "subject.google.recentLowUnanswered"],
      title: lowUn === 1 ? "One recent low review has no reply" : `${lowUn} recent low reviews have no reply`,
      finding: `Of your ${w} most recent reviews, ${low} ${low === 1 ? "is" : "are"} 3 stars or lower, and ${lowUn === low ? (low === 1 ? "it has no reply" : "none has a reply") : `${lowUn} of them ${lowUn === 1 ? "has" : "have"} no reply`} from the business.`,
      why: "Anyone who sorts your reviews by newest meets these first. A complaint with no answer shows only the customer's side.",
      action: "Reply to each one this week: short, specific to the job, no argument, and an offer to sort it out by phone.",
      because: lowUn === low ? (low === 1 ? "your one recent low review has no reply" : `none of your ${low} recent low reviews has a reply`) : `${lowUn} of your ${low} recent low reviews ${lowUn === 1 ? "has" : "have"} no reply`,
    });
  }
  if (low !== null && low >= 3) {
    opps.push({
      id: "low_share", kind: "gap", priority: 90, effort: "A week", when: "This month", refs: ["subject.google.recentLow"],
      title: themes?.complaints.length ? "Your recent low reviews share a complaint" : `${low} of your last ${w} reviews are 3 stars or lower`,
      because: `${low} of your last ${w} reviews are 3 stars or lower`,
      finding: `${low} of the ${w} most recent reviews are 3 stars or lower${themes?.complaints.length ? `. In the reviews we read, the recurring complaint was ${themes.complaints[0].toLowerCase().replace(/\.$/, "")}` : ""}.`,
      why: "These are your most recent reviews, so they describe the business as it runs now, whatever the older record says.",
      action: themes?.complaints.length ? "Fix the cause before the reviews: agree one change to how that part of the job is handled, then answer the reviews." : "Read the low reviews together, find what they have in common, and change one thing in how the job is run.",
    });
  }
  if (hasRatingGap && ratingGap !== null && ratingMedian !== null && sRating !== null) {
    opps.push({
      id: "rating_gap", kind: "gap", priority: 85, effort: "Ongoing", when: "Ongoing", refs: ["subject.google.rating", "competitors.google.rating"],
      title: `Your rating sits ${Math.abs(ratingGap).toFixed(1)} below the group`,
      because: `your rating is ${sRating.toFixed(1)} against a competitor median of ${ratingMedian.toFixed(1)}`,
      finding: `Your Google rating is ${sRating.toFixed(1)}. The middle rating among the ${plural(comps.length, "competitor")} compared is ${ratingMedian.toFixed(1)}.`,
      why: "The rating is printed beside your name wherever Google lists you, next to the ratings of the businesses around you.",
      action: "A rating moves with new reviews, not old ones. Ask every customer after a finished job, and resolve complaints before they are written up.",
    });
  }
  const quiet = newest && newest.midDays >= 90;
  const compsRecent = compNewest.filter((b) => b.midDays <= 30).length;
  if (quiet && newest) {
    opps.push({
      id: "recency", kind: "gap", priority: compNewest.length && compsRecent >= Math.ceil(compNewest.length / 2) ? 84 : 78, effort: "Ongoing", when: "This month", refs: ["subject.google.newestReviewAge", "competitors.google.newestReviewAge"],
      title: "Your newest review is months old",
      because: `your newest review was posted ${newest.label}`,
      finding: `Your most recent review was posted ${newest.label}.${compNewest.length ? ` ${compsRecent} of the ${compNewest.length} competitors checked have a review from the last month.` : ""}`,
      why: "With no recent review, a reader cannot tell from the listing how the business is running now.",
      action: "Start a simple habit: one honest request for a review after every completed job, to every customer, not only the happy ones.",
    });
  } else if (tenth && tenth.midDays >= 250 && !quiet) {
    opps.push({
      id: "pace", kind: "gap", priority: 70, effort: "Ongoing", when: "This month", refs: ["subject.google.tenthReviewAge"],
      title: "New reviews arrive slowly",
      because: `your ${w} most recent reviews go back to ${tenth.label}`,
      finding: `Your ${w} most recent reviews go back to ${tenth.label}.`,
      why: "With long gaps between reviews, the few recent ones stand for the whole business.",
      action: "Ask every customer after a finished job. Consistency matters more than volume.",
    });
  }
  if (volumeShare !== null && countMedian !== null && sCount !== null && volumeShare < PROTOCOL.volumeShare) {
    opps.push({
      id: "volume", kind: "gap", priority: volumeShare < 0.25 ? 80 : 74, effort: "Ongoing", when: "Ongoing", refs: ["subject.google.reviewCount", "competitors.google.reviewCount"],
      title: "You have fewer than half the reviews of the middle competitor",
      because: `you have ${plural(sCount, "review")} against a competitor median of ${fmtHalf(countMedian)}`,
      finding: `You have ${plural(sCount, "review")}. The middle figure among the competitors compared is ${fmtHalf(countMedian)}.`,
      why: "A rating built on a few dozen reviews moves a long way on one bad job. A rating built on hundreds barely moves.",
      action: "Volume comes from asking consistently over months. There is no legitimate shortcut, and buying or gating reviews breaches Google's rules and can breach consumer law.",
    });
  }
  if (replies !== null && replies <= 3 && (compReplyMedian === null || compReplyMedian >= 6)) {
    opps.push({
      id: "reply_habit", kind: "gap", priority: compReplyMedian !== null ? 72 : 60, effort: "An afternoon", when: "This week", refs: ["subject.google.recentReplies", "competitors.google.recentReplies"],
      title: "Most recent reviews have no reply",
      because: `${replies} of your last ${w} reviews ${replies === 1 ? "has" : "have"} a reply`,
      finding: `${replies} of your ${w} most recent reviews ${replies === 1 ? "has" : "have"} a reply from the business.${compReplyMedian !== null ? ` The middle figure among competitors checked is ${fmtHalf(compReplyMedian)} of ${w}.` : ""}`,
      why: "A reply is public and stays on the listing. It is the one part of a review you control.",
      action: "Reply to the last ten reviews, good and bad, in your own words. Then reply to each new one within a few days.",
    });
  }
  const gRating = sRating;
  (subject.otherPlatforms ?? []).forEach((o, i) => {
    const or = verified(o.rating, asOf);
    const oc = verified(o.reviewCount, asOf);
    if (gRating !== null && or !== null && oc !== null && oc >= 5 && gRating - or >= 0.5) {
      opps.push({
        id: `platform_${i}`, kind: "gap", priority: 66, effort: "A week", when: "This month", refs: [`subject.other.${i}.rating`, `subject.other.${i}.reviewCount`, "subject.google.rating"],
        title: `Your ${o.platform} rating is lower than your Google rating`,
        because: `${or.toFixed(1)} from ${plural(oc, "review")} on ${o.platform}, against ${gRating.toFixed(1)} on Google`,
        finding: `${o.platform} shows ${or.toFixed(1)} from ${plural(oc, "review")}, against ${gRating.toFixed(1)} on Google.`,
        why: "These pages are public and can appear when someone searches your business name.",
        action: `Claim the ${o.platform} page if you have not, answer what is there, and point future customers to the place you want them to review.`,
      });
    }
  });
  if (subject.listing) {
    const claimed = verified(subject.listing.claimed, asOf);
    const site = verified(subject.listing.websiteLinked, asOf);
    const hours = verified(subject.listing.hoursShown, asOf);
    if (claimed === false) opps.push({ id: "unclaimed", kind: "gap", priority: 88, effort: "An afternoon", when: "This week", refs: ["subject.listing.claimed"], title: "Your Google listing appears unclaimed", finding: "The listing shows the link Google offers to owners who have not claimed their profile.", why: "Until the profile is claimed you cannot reply to reviews or correct what it says about you.", action: "Claim and verify the profile from your own Google account. It takes a few minutes and a verification step from Google." });
    const missing = [site === false ? "a website link" : "", hours === false ? "opening hours" : ""].filter(Boolean);
    if (missing.length) opps.push({ id: "listing_basics", kind: "gap", priority: 58, effort: "An afternoon", when: "This week", refs: ["subject.listing.websiteLinked", "subject.listing.hoursShown"], title: "The listing is missing basics", finding: `The listing does not show ${missing.join(" or ")}.`, why: "A reader who cannot find your hours or website on the listing has to look elsewhere.", action: "Complete the profile from your Google account." });
  }
  if (themes?.complaints.length && !opps.some((o) => o.id === "low_share")) {
    opps.push({ id: "theme", kind: "gap", priority: 62, effort: "A week", when: "This month", refs: ["subject.themes"], title: "One complaint comes up more than once", finding: `In the ${themes.reviewsRead} reviews we read, the recurring complaint was ${themes.complaints[0].toLowerCase().replace(/\.$/, "")}.`, why: "A repeated complaint is usually a process, not a person. It tends to keep appearing until the process changes.", action: "Pick one change to how that part of the job is handled and see whether the complaint stops appearing." });
  }

  // Strengths: said plainly, so a strong business is not sent a list of invented problems.
  if (sRating !== null && ratingRank === 1 && comps.length >= PROTOCOL.minCompetitors) opps.push({ id: "lead_rating", kind: "strength", priority: 40, effort: "Ongoing", when: "Ongoing", refs: ["subject.google.rating", "competitors.google.rating"], title: "You hold the highest rating in the group", finding: `At ${sRating.toFixed(1)} you are rated at or above every competitor compared.`, why: "A lead is easier to keep than to win back.", action: "Keep asking every customer and keep replying. Check the comparison again in three months." });
  if (replies !== null && replies >= 8) opps.push({ id: "reply_strength", kind: "strength", priority: 35, effort: "Ongoing", when: "Ongoing", refs: ["subject.google.recentReplies"], title: "You reply to almost every review", finding: `${replies} of your ${w} most recent reviews have a reply from the business.`, why: compReplyMedian !== null ? `The middle figure among the competitors checked is ${fmtHalf(compReplyMedian)} of ${w}.` : "A reply is public and stays on the listing.", action: "Keep it up, and keep replies specific to the job." });

  opps.sort((a, b) => b.priority - a.priority);

  const notAssessed: string[] = [];
  const need: [keyof BusinessRecord["google"], string][] = [["newestReviewAge", "how recent your newest review is"], ["tenthReviewAge", "the pace of recent reviews"], ["recentLow", "the share of low reviews among the most recent"], ["recentReplies", "how often you reply"], ["recentLowUnanswered", "whether low reviews were answered"]];
  for (const [k, label] of need) if (v(subject, k) === null) notAssessed.push(`We could not verify ${label}.`);
  if (!themes) notAssessed.push("We did not read enough reviews to report recurring themes.");
  notAssessed.push("Complaints made privately, by phone or in person, are not visible to us.");
  notAssessed.push("Reviews on platforms not listed on the last page were not checked.");
  notAssessed.push("Whether any of this affects enquiries or revenue. Public data cannot show that.");

  return { subject, rows, comparators: comps.length, ratingMedian, countMedian, repliesMedian: compReplyMedian, ratingRank, countRank, groupSize, ratingGap, volumeShare, opportunities: opps, notAssessed };
}

/** A recommendation is one action. Several findings can lead to the same action, so they are grouped. */
export interface Recommendation {
  key: string;
  title: string;
  detail: string;
  effort: Opportunity["effort"];
  when: Opportunity["when"];
  /** The findings that lead to this action, each in a few words with its figures. */
  because: string[];
}

const ACTIONS: Record<string, { key: string; title: string; detail: string }> = {
  unanswered_low: { key: "reply", title: "Reply to the low reviews that have no answer", detail: "Short, specific to the job, no argument, and an offer to sort it out by phone." },
  low_share: { key: "fix_cause", title: "Fix the cause, then answer the reviews", detail: "Agree one change to how that part of the job is handled. A reply that describes a real change reads better than an apology." },
  theme: { key: "fix_cause", title: "Fix the cause, then answer the reviews", detail: "Agree one change to how that part of the job is handled. A reply that describes a real change reads better than an apology." },
  rating_gap: { key: "ask", title: "Ask every customer for a review after the job", detail: "One honest request after every completed job, to every customer, not only the happy ones. Never offer anything in return: incentives and selective asking breach Google's rules and can mislead customers under consumer law." },
  recency: { key: "ask", title: "Ask every customer for a review after the job", detail: "One honest request after every completed job, to every customer, not only the happy ones. Never offer anything in return: incentives and selective asking breach Google's rules and can mislead customers under consumer law." },
  pace: { key: "ask", title: "Ask every customer for a review after the job", detail: "One honest request after every completed job, to every customer, not only the happy ones. Never offer anything in return: incentives and selective asking breach Google's rules and can mislead customers under consumer law." },
  volume: { key: "ask", title: "Ask every customer for a review after the job", detail: "One honest request after every completed job, to every customer, not only the happy ones. Never offer anything in return: incentives and selective asking breach Google's rules and can mislead customers under consumer law." },
  reply_habit: { key: "reply", title: "Reply to every new review within a few days", detail: "Start with the last ten, good and bad, in your own words. Then keep the habit." },
  unclaimed: { key: "claim", title: "Claim and verify your Google profile", detail: "Do it from your own Google account. Until it is claimed you cannot reply to reviews or correct the listing." },
  listing_basics: { key: "basics", title: "Complete the basics on the listing", detail: "Add what is missing from your own Google account." },
  lead_rating: { key: "hold", title: "Hold the position and check again in three months", detail: "Keep asking every customer and keep replying. A lead is easier to keep than to win back." },
  reply_strength: { key: "hold", title: "Hold the position and check again in three months", detail: "Keep asking every customer and keep replying. A lead is easier to keep than to win back." },
};

const EFFORT_ORDER: Opportunity["effort"][] = ["An afternoon", "A week", "Ongoing"];
const WHEN_ORDER: Opportunity["when"][] = ["This week", "This month", "Ongoing"];

/** Groups findings into distinct actions, keeping priority order. Gaps come before strengths. */
export function recommend(opps: Opportunity[]): Recommendation[] {
  const out: Recommendation[] = [];
  const hasGaps = opps.some((o) => o.kind === "gap");
  for (const o of opps) {
    if (hasGaps && o.kind === "strength") continue;
    const a = ACTIONS[o.id] ?? (o.id.startsWith("platform_") ? { key: o.id, title: "Read and answer what is on the other platform", detail: o.action } : { key: o.id, title: o.title, detail: o.action });
    const existing = out.find((r) => r.key === a.key);
    const why = o.because ?? `${o.title.charAt(0).toLowerCase()}${o.title.slice(1)}`;
    if (existing) {
      existing.because.push(why);
      if (a.key === "reply" && o.id === "reply_habit") existing.detail += " Then reply to each new review, good or bad, within a few days.";
      if (EFFORT_ORDER.indexOf(o.effort) > EFFORT_ORDER.indexOf(existing.effort)) existing.effort = o.effort;
      if (WHEN_ORDER.indexOf(o.when) < WHEN_ORDER.indexOf(existing.when)) existing.when = o.when;
    } else out.push({ key: a.key, title: a.title, detail: a.detail, effort: o.effort, when: o.when, because: [why] });
  }
  return out;
}
