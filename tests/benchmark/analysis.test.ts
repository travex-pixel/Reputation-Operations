import test from "node:test";
import assert from "node:assert/strict";
import { analyse, recommend, type Opportunity } from "../../src/lib/benchmark/analyse";
import { buildReport, verifyReport } from "../../src/lib/benchmark/report";
import { readiness } from "../../src/lib/benchmark/checks";
import { observed, unavailable } from "../../src/lib/benchmark/builders";
import { ASOF, AT, BY, biz, daysBefore, makeCase, themeEvidence, type CompVals, type SubjectVals } from "./helpers";

const oppIds = (c: ReturnType<typeof makeCase>) => analyse(c, ASOF).opportunities.map((o) => o.id);
const fires = (id: string, opts: Parameters<typeof makeCase>[0]) => oppIds(makeCase(opts)).includes(id);
const opp = (c: ReturnType<typeof makeCase>, id: string) => analyse(c, ASOF).opportunities.find((o) => o.id === id);
const comps = (...v: CompVals[]) => v;

// ---------------------------------------------------------------- 6. medians and ranks
test("baseline fixture yields no opportunities at all", () => {
  assert.deepEqual(oppIds(makeCase()), []);
});

test("median of an odd number of competitors is the middle value", () => {
  const a = analyse(makeCase({ comps: comps({ rating: 4.2, count: 10 }, { rating: 4.8, count: 300 }, { rating: 4.5, count: 40 }) }), ASOF);
  assert.equal(a.ratingMedian, 4.5);
  assert.equal(a.countMedian, 40);
  assert.equal(a.comparators, 3);
});

test("median of an even number of competitors is the mean of the middle two", () => {
  const a = analyse(makeCase({ comps: comps({ rating: 4.2, count: 10 }, { rating: 4.8, count: 20 }, { rating: 4.4, count: 30 }, { rating: 4.6, count: 40 }) }), ASOF);
  assert.equal(a.ratingMedian, 4.5);
  assert.equal(a.countMedian, 25);
});

test("half-median review count is kept exact, never rounded up or down", () => {
  const a = analyse(makeCase({ comps: comps({ count: 10 }, { count: 15 }, { count: 90 }, { count: 95 }) }), ASOF);
  assert.equal(a.countMedian, 52.5); // (15+90)/2
  const b = analyse(makeCase({ comps: comps({ count: 10 }, { count: 15 }) }), ASOF);
  assert.equal(b.countMedian, 12.5);
});

test("half-median rating (4.65) is rounded to one decimal", () => {
  const a = analyse(makeCase({ comps: comps({ rating: 4.6 }, { rating: 4.7 }) }), ASOF);
  assert.equal(a.ratingMedian, 4.7);
});

test("replies median needs at least two competitors with a verified figure, and may be a half", () => {
  assert.equal(analyse(makeCase({ comps: comps({ replies: 6 }, {}, {}) }), ASOF).repliesMedian, null);
  assert.equal(analyse(makeCase({ comps: comps({ replies: 6 }, { replies: 9 }, {}) }), ASOF).repliesMedian, 7.5);
  assert.equal(analyse(makeCase({ comps: comps({ replies: 0 }, { replies: 0 }, {}) }), ASOF).repliesMedian, 0);
});

test("a single competitor gives that competitor's figures as the median", () => {
  const a = analyse(makeCase({ comps: comps({ rating: 3.9, count: 7 }) }), ASOF);
  assert.equal(a.ratingMedian, 3.9);
  assert.equal(a.countMedian, 7);
});

test("no verified competitors: medians, gap and share are null", () => {
  const a = analyse(makeCase({ comps: [] }), ASOF);
  assert.equal(a.ratingMedian, null);
  assert.equal(a.countMedian, null);
  assert.equal(a.ratingGap, null);
  assert.equal(a.volumeShare, null);
  assert.equal(a.groupSize, 1);
  assert.equal(a.ratingRank, 1); // alone, trivially first
});

test("ranks: best is 1, ties share the better rank and do not push each other down", () => {
  const sub: SubjectVals = { rating: 4.5, count: 100 };
  const a = analyse(makeCase({ subject: sub, comps: comps({ rating: 4.5, count: 100 }, { rating: 4.5, count: 100 }, { rating: 4.8, count: 200 }) }), ASOF);
  assert.equal(a.ratingRank, 2); // only 4.8 is strictly higher
  assert.equal(a.countRank, 2);
  assert.equal(a.groupSize, 4);
  const top = analyse(makeCase({ subject: { rating: 4.9, count: 500 }, comps: comps({ rating: 4.8, count: 10 }, { rating: 4.9, count: 20 }, {}) }), ASOF);
  assert.equal(top.ratingRank, 1);
  assert.equal(top.countRank, 1);
  const bottom = analyse(makeCase({ subject: { rating: 3.0, count: 1 }, comps: comps({}, {}, {}) }), ASOF);
  assert.equal(bottom.ratingRank, 4);
  assert.equal(bottom.countRank, 4);
});

test("ratingGap = subject minus median, to one decimal; volumeShare = subject / median", () => {
  const a = analyse(makeCase({ subject: { rating: 4.3, count: 25 }, comps: comps({ rating: 4.7, count: 100 }, { rating: 4.7, count: 100 }, { rating: 4.7, count: 100 }) }), ASOF);
  assert.equal(a.ratingGap, -0.4);
  assert.equal(a.volumeShare, 0.25);
});

test("the rating gap is consistent with the displayed (rounded) median, for every half-median", () => {
  const bad: string[] = [];
  for (let s = 10; s <= 50; s++) {
    for (const [lo, hi] of [[46, 47], [43, 44], [40, 41], [47, 48], [48, 49]]) {
      const a = analyse(makeCase({ subject: { rating: s / 10 }, comps: comps({ rating: lo / 10 }, { rating: hi / 10 }, { rating: hi / 10 }, { rating: lo / 10 }) }), ASOF);
      if (a.ratingMedian === null || a.ratingGap === null) continue;
      const shown = Math.round((s / 10 - a.ratingMedian) * 10) / 10;
      if (Math.abs(shown - a.ratingGap) > 1e-9) bad.push(`${s / 10} vs ${a.ratingMedian}: gap ${a.ratingGap} but shown ${shown}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("report never prints a gap or median that verifyReport rejects, across half-medians", () => {
  const bad: string[] = [];
  for (let s = 30; s <= 49; s++) {
    for (const [lo, hi] of [[46, 47], [44, 45], [48, 49]]) {
      const c = makeCase({ subject: { rating: s / 10 }, comps: comps({ rating: lo / 10 }, { rating: hi / 10 }, { rating: hi / 10 }, { rating: lo / 10 }) });
      const stray = verifyReport(buildReport(c, ASOF));
      if (stray.length) bad.push(`${s / 10} vs ${lo / 10}/${hi / 10}: ${JSON.stringify(stray)}`);
    }
  }
  assert.deepEqual(bad, []);
});

// ---------------------------------------------------------------- 7. opportunity rules
test("unanswered_low fires with verified recentLow and recentLowUnanswered >= 1", () => {
  const o = opp(makeCase({ subject: { low: 2, lowUn: 1 } }), "unanswered_low")!;
  assert.ok(o);
  assert.equal(o.kind, "gap");
  assert.equal(o.title, "One recent low review has no reply");
  assert.match(o.finding, /2 are 3 stars or lower, and 1 of them has no reply/);
  assert.deepEqual(o.refs, ["subject.google.recentLow", "subject.google.recentLowUnanswered"]);
});

test("unanswered_low wording when all low reviews are unanswered", () => {
  assert.match(opp(makeCase({ subject: { low: 1, lowUn: 1 } }), "unanswered_low")!.finding, /1 is 3 stars or lower, and it has no reply/);
  assert.match(opp(makeCase({ subject: { low: 2, lowUn: 2 } }), "unanswered_low")!.finding, /none has a reply/);
  assert.equal(opp(makeCase({ subject: { low: 2, lowUn: 2 } }), "unanswered_low")!.title, "2 recent low reviews have no reply");
});

test("unanswered_low does not fire at 0 unanswered, or when either input is unavailable, stale or indicative", () => {
  assert.equal(fires("unanswered_low", { subject: { low: 2, lowUn: 0 } }), false);
  assert.equal(fires("unanswered_low", { subject: { low: 2, lowUn: null } }), false);
  assert.equal(fires("unanswered_low", { subject: { low: null, lowUn: 1 } }), false);
  const stale = makeCase({ subject: { low: 2, lowUn: 1 } });
  biz(stale, "s-1").google.recentLowUnanswered = observed(1, BY, "https://x.test", daysBefore(30));
  assert.equal(oppIds(stale).includes("unanswered_low"), false);
  const ind = makeCase({ subject: { low: 2, lowUn: 1 } });
  biz(ind, "s-1").google.recentLow.evidence!.method = "owner_supplied";
  assert.equal(oppIds(ind).includes("unanswered_low"), false);
});

test("low_share fires at 3 or more low reviews in the last 10, not at 2, not when unavailable", () => {
  assert.equal(fires("low_share", { subject: { low: 3 } }), true);
  assert.equal(fires("low_share", { subject: { low: 2 } }), false);
  assert.equal(fires("low_share", { subject: { low: null } }), false);
  assert.equal(opp(makeCase({ subject: { low: 4 } }), "low_share")!.title, "4 of your last 10 reviews are 3 stars or lower");
});

test("low_share quotes the first complaint theme only when enough reviews were read", () => {
  const withThemes = makeCase({ subject: { low: 3 } });
  biz(withThemes, "s-1").themes = { reviewsRead: 10, praise: [], complaints: ["Late arrival."], evidence: themeEvidence() };
  assert.match(opp(withThemes, "low_share")!.finding, /recurring complaint was late arrival\.$/);
  const few = makeCase({ subject: { low: 3 } });
  biz(few, "s-1").themes = { reviewsRead: 4, praise: [], complaints: ["Late arrival."], evidence: themeEvidence() };
  assert.doesNotMatch(opp(few, "low_share")!.finding, /late arrival/i);
});

test("rating_gap fires when the subject is 0.2 or more below the median, not at 0.1", () => {
  const c = (r: number) => ({ subject: { rating: r }, comps: comps({ rating: 4.8 }, { rating: 4.8 }, { rating: 4.8 }) });
  assert.equal(fires("rating_gap", c(4.4)), true);
  assert.equal(fires("rating_gap", c(4.6)), true); // exactly -0.2
  assert.equal(fires("rating_gap", c(4.7)), false);
  assert.equal(fires("rating_gap", c(4.8)), false);
  assert.equal(fires("rating_gap", c(5.0)), false);
  const o = opp(makeCase(c(4.4)), "rating_gap")!;
  assert.equal(o.title, "Your rating sits 0.4 below the group");
  assert.match(o.finding, /4\.4\. The middle rating among the 3 competitors compared is 4\.8/);
});

test("rating_gap needs both subject rating and competitor median", () => {
  assert.equal(fires("rating_gap", { subject: { rating: null }, comps: comps({ rating: 4.9 }, { rating: 4.9 }, { rating: 4.9 }) }), false);
  assert.equal(fires("rating_gap", { subject: { rating: 3.0 }, comps: [] }), false);
  assert.equal(fires("rating_gap", { subject: { rating: 3.0 }, comps: comps({ rating: null }, { rating: null }, { rating: null }) }), false);
  const stale = makeCase({ subject: { rating: 3.0 } });
  biz(stale, "s-1").google.rating = observed(3.0, BY, "https://x.test", daysBefore(20));
  assert.equal(oppIds(stale).includes("rating_gap"), false);
});

test("recency fires when the newest review is 3 months old or more, not at 1-2 months", () => {
  assert.equal(fires("recency", { subject: { newest: "m6" } }), true);
  assert.equal(fires("recency", { subject: { newest: "m12" } }), true);
  assert.equal(fires("recency", { subject: { newest: "y2" } }), true);
  assert.equal(fires("recency", { subject: { newest: "m3" } }), false);
  assert.equal(fires("recency", { subject: { newest: "w1" } }), false);
  assert.equal(fires("recency", { subject: { newest: null } }), false);
});

test("recency finding counts competitors with a review in the last month, and ranks higher when most do", () => {
  const busy = opp(makeCase({ subject: { newest: "m6" }, comps: comps({ newest: "w1" }, { newest: "m1" }, { newest: "m6" }) }), "recency")!;
  assert.match(busy.finding, /2 of the 3 competitors checked have a review from the last month/);
  assert.equal(busy.priority, 84);
  const quiet = opp(makeCase({ subject: { newest: "m6" }, comps: comps({ newest: "m6" }, { newest: "m12" }, { newest: "m6" }) }), "recency")!;
  assert.equal(quiet.priority, 78);
  const alone = opp(makeCase({ subject: { newest: "m6" }, comps: comps({ newest: null }, { newest: null }, { newest: null }) }), "recency")!;
  assert.doesNotMatch(alone.finding, /competitors checked/);
});

test("pace fires when the 10th newest review is 6+ months old and the newest is recent; recency takes precedence", () => {
  assert.equal(fires("pace", { subject: { newest: "m1", tenth: "m12" } }), true);
  assert.equal(fires("pace", { subject: { newest: "m1", tenth: "y1" } }), true);
  assert.equal(fires("pace", { subject: { newest: "m1", tenth: "m6" } }), false);
  assert.equal(fires("pace", { subject: { newest: "m1", tenth: null } }), false);
  const quiet = oppIds(makeCase({ subject: { newest: "m6", tenth: "y2" } }));
  assert.ok(quiet.includes("recency"));
  assert.ok(!quiet.includes("pace"));
});

test("volume fires when the count is under half the median, not at exactly half", () => {
  const c = (n: number) => ({ subject: { count: n }, comps: comps({ count: 100 }, { count: 100 }, { count: 100 }) });
  assert.equal(fires("volume", c(49)), true);
  assert.equal(fires("volume", c(50)), false);
  assert.equal(fires("volume", c(100)), false);
  assert.equal(opp(makeCase(c(20)), "volume")!.priority, 80); // under a quarter
  assert.equal(opp(makeCase(c(30)), "volume")!.priority, 74);
  assert.equal(opp(makeCase(c(1)), "volume")!.title, "You have fewer than half the reviews of the middle competitor");
  assert.match(opp(makeCase(c(1)), "volume")!.finding, /You have 1 review\./);
});

test("volume needs both the subject count and a competitor median", () => {
  assert.equal(fires("volume", { subject: { count: null, rating: null } }), false);
  assert.equal(fires("volume", { subject: { count: 1 }, comps: [] }), false);
  assert.equal(fires("volume", { subject: { count: 1 }, comps: comps({ count: null }, { count: null }, { count: null }) }), false);
});

test("reply_habit fires on 3 or fewer replies when competitors are unknown or median 6+", () => {
  assert.equal(fires("reply_habit", { subject: { replies: 3 } }), true); // competitors not collected
  assert.equal(fires("reply_habit", { subject: { replies: 4 } }), false);
  assert.equal(fires("reply_habit", { subject: { replies: 0 }, comps: comps({ replies: 8 }, { replies: 9 }, {}) }), true);
  assert.equal(fires("reply_habit", { subject: { replies: 0 }, comps: comps({ replies: 3 }, { replies: 2 }, {}) }), false); // competitors do not reply either
  assert.equal(fires("reply_habit", { subject: { replies: 0 }, comps: comps({ replies: 6 }, { replies: 6 }, {}) }), true);
  assert.equal(fires("reply_habit", { subject: { replies: null } }), false);
  const o = opp(makeCase({ subject: { replies: 2 }, comps: comps({ replies: 6 }, { replies: 9 }, {}) }), "reply_habit")!;
  assert.equal(o.priority, 72);
  assert.match(o.finding, /2 of your 10 most recent reviews have a reply.*is 7\.5 of 10/);
  assert.equal(opp(makeCase({ subject: { replies: 1 } }), "reply_habit")!.priority, 60);
  assert.match(opp(makeCase({ subject: { replies: 1 } }), "reply_habit")!.finding, /1 of your 10 most recent reviews has a reply from the business\.$/);
});

test("platform_N fires on a 0.5 gap with at least 5 reviews, from verified evidence only", () => {
  const withPlatform = (rating: number | null, count: number | null, mutate?: (m: ReturnType<typeof makeCase>) => void) => {
    const c = makeCase({ subject: { rating: 4.7 } });
    biz(c, "s-1").otherPlatforms = [{ platform: "ProductReview", rating: rating === null ? unavailable("x") : observed(rating, BY, "https://p.test", AT), reviewCount: count === null ? unavailable("x") : observed(count, BY, "https://p.test", AT) }];
    mutate?.(c);
    return oppIds(c).includes("platform_0");
  };
  assert.equal(withPlatform(4.2, 5), true); // exactly 0.5 and exactly 5
  assert.equal(withPlatform(4.3, 5), false); // 0.4
  assert.equal(withPlatform(3.0, 4), false); // too few reviews
  assert.equal(withPlatform(3.0, null), false);
  assert.equal(withPlatform(null, 10), false);
  assert.equal(withPlatform(4.9, 10), false); // platform is better, not worse
  assert.equal(withPlatform(3.0, 10, (c) => (biz(c, "s-1").otherPlatforms![0].rating.evidence!.method = "third_party_page")), false);
  const c = makeCase();
  biz(c, "s-1").otherPlatforms = [{ platform: "hipages", rating: observed(3.9, BY, "https://p.test", AT), reviewCount: observed(12, BY, "https://p.test", AT) }];
  const o = opp(c, "platform_0")!;
  assert.match(o.finding, /^hipages shows 3\.9 from 12 reviews, against 4\.7 on Google\.$/);
});

test("unclaimed fires only on a verified claimed=false", () => {
  const c = (v: boolean | null) => {
    const k = makeCase();
    biz(k, "s-1").listing!.claimed = v === null ? unavailable("x") : observed(v, BY, "https://x.test", AT);
    return oppIds(k).includes("unclaimed");
  };
  assert.equal(c(false), true);
  assert.equal(c(true), false);
  assert.equal(c(null), false);
  const stale = makeCase();
  biz(stale, "s-1").listing!.claimed = observed(false, BY, "https://x.test", daysBefore(30));
  assert.equal(oppIds(stale).includes("unclaimed"), false);
});

test("listing_basics fires only on verified false for website or hours, and names what is missing", () => {
  const c = makeCase();
  biz(c, "s-1").listing!.websiteLinked = observed(false, BY, "https://x.test", AT);
  biz(c, "s-1").listing!.hoursShown = observed(false, BY, "https://x.test", AT);
  assert.match(opp(c, "listing_basics")!.finding, /a website link or opening hours/);
  const none = makeCase();
  biz(none, "s-1").listing!.websiteLinked = observed(true, BY, "https://x.test", AT);
  biz(none, "s-1").listing!.hoursShown = unavailable("x");
  assert.equal(oppIds(none).includes("listing_basics"), false);
  const hoursOnly = makeCase();
  biz(hoursOnly, "s-1").listing!.hoursShown = observed(false, BY, "https://x.test", AT);
  assert.match(opp(hoursOnly, "listing_basics")!.finding, /opening hours\.$/);
});

test("theme fires with 5+ reviews read and a complaint, but not when low_share already says it", () => {
  const c = (read: number, complaints: string[], low = 0) => {
    const k = makeCase({ subject: { low } });
    biz(k, "s-1").themes = { reviewsRead: read, praise: [], complaints, evidence: themeEvidence() };
    return oppIds(k);
  };
  assert.ok(c(5, ["Late arrival."]).includes("theme"));
  assert.ok(!c(4, ["Late arrival."]).includes("theme"));
  assert.ok(!c(10, []).includes("theme"));
  const both = c(10, ["Late arrival."], 3);
  assert.ok(both.includes("low_share"));
  assert.ok(!both.includes("theme"));
});

test("lead_rating fires when the subject is top with 3+ competitors, ties included; never with fewer", () => {
  const top = (r: number, n = 3) => ({ subject: { rating: r }, comps: Array.from({ length: n }, () => ({ rating: 4.8 })) });
  assert.equal(fires("lead_rating", top(4.9)), true);
  assert.equal(fires("lead_rating", top(4.8)), true); // level with the best
  assert.equal(fires("lead_rating", top(4.7)), false);
  assert.equal(fires("lead_rating", top(5.0, 2)), false);
  assert.equal(fires("lead_rating", { subject: { rating: null }, comps: comps({}, {}, {}) }), false);
  assert.equal(opp(makeCase(top(4.9)), "lead_rating")!.kind, "strength");
});

test("reply_strength fires at 8 or more replies in 10, not at 7, not when unavailable", () => {
  assert.equal(fires("reply_strength", { subject: { replies: 8 } }), true);
  assert.equal(fires("reply_strength", { subject: { replies: 10 } }), true);
  assert.equal(fires("reply_strength", { subject: { replies: 7 } }), false);
  assert.equal(fires("reply_strength", { subject: { replies: null } }), false);
  assert.equal(opp(makeCase({ subject: { replies: 9 } }), "reply_strength")!.kind, "strength");
});

test("opportunities are sorted by priority, highest first", () => {
  const o = analyse(makeCase({ subject: { low: 3, lowUn: 2, rating: 4.3, newest: "m6", count: 10, replies: 0 } }), ASOF).opportunities;
  const p = o.map((x) => x.priority);
  assert.deepEqual(p, [...p].sort((a, b) => b - a));
  assert.ok(o.length >= 5);
});

test("every finding's refs point at metric families the engine records", () => {
  const o = analyse(makeCase({ subject: { low: 3, lowUn: 2, rating: 4.3, newest: "m6", count: 10, replies: 0 } }), ASOF).opportunities;
  for (const x of o) for (const r of x.refs) assert.match(r, /^(subject|competitors)\.(google|listing|other\.\d+|themes)/);
});

test("no gaps: no invented gaps, 'no gap' wording, strengths reported plainly", () => {
  const c = makeCase({ subject: { rating: 4.9, replies: 9 }, comps: comps({ rating: 4.8 }, { rating: 4.7 }, { rating: 4.8 }) });
  const a = analyse(c, ASOF);
  assert.deepEqual(a.opportunities.map((o) => o.kind), ["strength", "strength"]);
  const rep = buildReport(c, ASOF);
  assert.match(rep.summary.join(" "), /We found no gap that the evidence supports/);
  assert.match(rep.opportunitiesNote, /does not support any significant gap/);
  assert.deepEqual(rep.opportunities.map((o) => o.id).sort(), ["lead_rating", "reply_strength"]);
  assert.deepEqual(rep.recommendations.map((r) => r.key), ["hold"]);
  assert.deepEqual(verifyReport(rep), []);
});

test("no gaps and no strengths: report has zero opportunities and does not pad", () => {
  const rep = buildReport(makeCase(), ASOF);
  assert.deepEqual(rep.opportunities, []);
  assert.deepEqual(rep.recommendations, []);
  assert.match(rep.summary.join(" "), /We found no gap/);
  assert.doesNotMatch(rep.summary.join(" "), /stand out/);
  assert.deepEqual(verifyReport(rep), []);
});

test("one gap and two gaps: wording says so and the list is not padded", () => {
  const one = buildReport(makeCase({ subject: { low: 2, lowUn: 1 } }), ASOF);
  assert.match(one.opportunitiesNote, /one significant gap/);
  assert.match(one.summary.join(" "), /One thing stands out/);
  const two = buildReport(makeCase({ subject: { low: 2, lowUn: 1, newest: "m6" } }), ASOF);
  assert.match(two.opportunitiesNote, /two significant gaps/);
  assert.match(two.summary.join(" "), /Two things stand out/);
  assert.equal(two.opportunities.length, 2);
});

test("with fewer than 3 gaps, strengths top up the list of three after the gaps", () => {
  const rep = buildReport(makeCase({ subject: { low: 2, lowUn: 1, replies: 9, rating: 4.9 }, comps: comps({ rating: 4.8 }, { rating: 4.8 }, { rating: 4.8 }) }), ASOF);
  assert.deepEqual(rep.opportunities.map((o) => o.kind), ["gap", "strength", "strength"]);
});

test("notAssessed lists every unverified subject metric and the standing caveats", () => {
  const a = analyse(makeCase({ subject: { newest: null, tenth: null, low: null, replies: null, lowUn: null } }), ASOF);
  assert.equal(a.notAssessed.filter((s) => s.startsWith("We could not verify")).length, 5);
  assert.ok(a.notAssessed.some((s) => /not read enough reviews/.test(s)));
  const full = analyse(makeCase(), ASOF);
  assert.equal(full.notAssessed.filter((s) => s.startsWith("We could not verify")).length, 0);
});

// ---------------------------------------------------------------- 8. recommend()
const O = (id: string, kind: "gap" | "strength", title: string, effort: Opportunity["effort"], when: Opportunity["when"]): Opportunity =>
  ({ id, kind, title, finding: "", why: "", action: "do it", effort, when, priority: 1, refs: [] });

test("recommend groups findings with the same action into one recommendation with all becauses", () => {
  const recs = recommend([O("rating_gap", "gap", "A", "Ongoing", "Ongoing"), O("recency", "gap", "B", "Ongoing", "This month"), O("volume", "gap", "C", "Ongoing", "Ongoing"), O("pace", "gap", "D", "Ongoing", "This month")]);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].key, "ask");
  assert.deepEqual(recs[0].because, ["a", "b", "c", "d"]); // no figure-specific reason given, so the title in lower case
  assert.equal(recs[0].when, "This month"); // soonest wins
});

test("recommend: low_share and theme share the fix_cause action", () => {
  const recs = recommend([O("low_share", "gap", "L", "A week", "This month"), O("theme", "gap", "T", "A week", "This month")]);
  assert.deepEqual(recs.map((r) => [r.key, r.because]), [["fix_cause", ["l", "t"]]]);
});

test("recommend: effort takes the heaviest, when takes the soonest", () => {
  const recs = recommend([O("unclaimed", "gap", "x", "An afternoon", "This week"), O("rating_gap", "gap", "y", "Ongoing", "Ongoing"), O("recency", "gap", "z", "A week", "This week")]);
  const ask = recs.find((r) => r.key === "ask")!;
  assert.equal(ask.effort, "Ongoing");
  assert.equal(ask.when, "This week");
});

test("recommend drops strengths when any gap exists, keeps and groups them when none", () => {
  const withGap = recommend([O("unanswered_low", "gap", "G", "An afternoon", "This week"), O("lead_rating", "strength", "S1", "Ongoing", "Ongoing"), O("reply_strength", "strength", "S2", "Ongoing", "Ongoing")]);
  assert.deepEqual(withGap.map((r) => r.key), ["reply"]);
  assert.ok(!withGap.some((r) => r.because.includes("s1") || r.because.includes("s2")));
  const strengthsOnly = recommend([O("lead_rating", "strength", "S1", "Ongoing", "Ongoing"), O("reply_strength", "strength", "S2", "Ongoing", "Ongoing")]);
  assert.deepEqual(strengthsOnly.map((r) => [r.key, r.because]), [["hold", ["s1", "s2"]]]);
});

test("recommend keeps priority order of first appearance and handles empty, platform and unknown ids", () => {
  assert.deepEqual(recommend([]), []);
  const recs = recommend([O("unclaimed", "gap", "a", "An afternoon", "This week"), O("platform_0", "gap", "b", "A week", "This month"), O("platform_1", "gap", "c", "A week", "This month"), O("mystery", "gap", "d", "A week", "This month")]);
  assert.deepEqual(recs.map((r) => r.key), ["claim", "platform_0", "platform_1", "mystery"]);
  assert.equal(recs[1].title, "Read and answer what is on the other platform");
  assert.equal(recs[3].title, "d");
});

test("report recommendations are capped at 5 even when more actions exist", () => {
  const c = makeCase({ subject: { low: 3, lowUn: 2, rating: 4.3, newest: "m6", tenth: "y1", count: 10, replies: 1 }, comps: comps({ replies: 8 }, { replies: 9 }, { replies: 8 }) });
  biz(c, "s-1").listing!.claimed = observed(false, BY, "https://x.test", AT);
  biz(c, "s-1").listing!.websiteLinked = observed(false, BY, "https://x.test", AT);
  biz(c, "s-1").otherPlatforms = [{ platform: "hipages", rating: observed(3.0, BY, "https://p.test", AT), reviewCount: observed(12, BY, "https://p.test", AT) }];
  const rep = buildReport(c, ASOF);
  const all = recommend(analyse(c, ASOF).opportunities);
  assert.ok(all.length > 5, `expected more than 5 distinct actions, got ${all.length}`);
  assert.equal(rep.recommendations.length, 5);
  assert.deepEqual(rep.recommendations.map((r) => r.key), all.slice(0, 5).map((r) => r.key));
  assert.equal(readiness(c, ASOF).canIssue, true);
  assert.deepEqual(verifyReport(rep), []);
});
