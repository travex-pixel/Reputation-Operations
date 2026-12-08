import test from "node:test";
import assert from "node:assert/strict";
import { readiness, runChecks } from "../../src/lib/benchmark/checks";
import { analyse } from "../../src/lib/benchmark/analyse";
import { buildReport } from "../../src/lib/benchmark/report";
import { PROTOCOL, statusOf, verified } from "../../src/lib/benchmark/protocol";
import { observed, unavailable } from "../../src/lib/benchmark/builders";
import type { Evidence } from "../../src/lib/benchmark/types";
import { ASOF, AT, BY, biz, clone, competitor, daysBefore, find, makeCase, sampleCase, subject } from "./helpers";

const sev = (c: ReturnType<typeof makeCase>, id: string) => find(runChecks(c, ASOF), id)?.severity;

test("baseline fixture is issuable (sanity for every other test)", () => {
  const r = readiness(makeCase(), ASOF);
  assert.equal(r.canIssue, true, JSON.stringify(r.flags));
});

// ---------------------------------------------------------------- 2. never invent
test("subject rating null: blocks, cannot issue, rank and gap are null", () => {
  const c = makeCase({ subject: { rating: null } });
  const r = readiness(c, ASOF);
  assert.equal(r.canIssue, false);
  assert.ok(r.blocks.some((f) => f.id === "subject.core"));
  const a = analyse(c, ASOF);
  assert.equal(a.ratingRank, null);
  assert.equal(a.ratingGap, null);
  assert.equal(a.rows[0].rating, null);
  assert.ok(!a.opportunities.some((o) => o.id === "rating_gap" || o.id === "lead_rating"));
});

test("subject rating null: key figure shows an unavailable marker, never 0 or a number", () => {
  const rep = buildReport(makeCase({ subject: { rating: null } }), ASOF);
  const kf = rep.keyFigures.find((k) => k.label === "Google rating")!;
  assert.equal(kf.value, "n/a");
  assert.equal(kf.note, "");
  assert.equal(rep.draft, true);
  assert.match(rep.summary.join(" "), /could not be verified/);
  assert.ok(!/\b0\b|\b0\.0\b/.test(rep.summary.join(" ")));
  const row = rep.evidence.find((e) => e.isSubject && e.metric === "Google rating")!;
  assert.match(row.value, /^Not available/);
  assert.equal(row.status, "unavailable");
});

test("subject review count null: key figure is unavailable, not 0", () => {
  const rep = buildReport(makeCase({ subject: { count: null } }), ASOF);
  assert.equal(rep.keyFigures.find((k) => k.label === "Google reviews")!.value, "n/a");
  assert.equal(analyse(makeCase({ subject: { count: null } }), ASOF).volumeShare, null);
});

test("competitor with null rating is excluded from the median, not counted as 0", () => {
  const c = makeCase({ comps: [{ rating: 4.0 }, { rating: 5.0 }, { rating: null }] });
  const a = analyse(c, ASOF);
  assert.equal(a.comparators, 2);
  assert.equal(a.ratingMedian, 4.5); // a zero would give 4.0
  assert.equal(a.rows.length, 3);
  assert.ok(!a.rows.some((r) => r.id === "c-3"));
});

test("competitor with null review count is excluded from both medians", () => {
  const c = makeCase({ comps: [{ count: 10 }, { count: 30 }, { count: null }] });
  const a = analyse(c, ASOF);
  assert.equal(a.comparators, 2);
  assert.equal(a.countMedian, 20);
});

test("competitor with unconfirmed identity is excluded from analysis even with verified figures", () => {
  const c = makeCase();
  biz(c, "c-1").identity.confirmed = false;
  assert.equal(analyse(c, ASOF).comparators, 2);
  assert.equal(find(runChecks(c, ASOF), "c-1.identity")?.severity, "block");
});

test("evidence with no url, no observedAt or no observer is not verified and is blocked", () => {
  for (const field of ["url", "observedAt", "observer"] as const) {
    const c = makeCase();
    const m = biz(c, "s-1").google.rating;
    (m.evidence as Evidence)[field] = "";
    assert.equal(statusOf(m, ASOF), "indicative", field);
    assert.equal(verified(m, ASOF), null, field);
    assert.equal(sev(c, `s-1.google.rating.evidence`), "block", field);
    assert.equal(readiness(c, ASOF).canIssue, false, field);
    assert.equal(analyse(c, ASOF).rows[0].rating, null, field);
  }
});

test("value with no evidence object at all is not verified and is blocked", () => {
  const c = makeCase();
  biz(c, "s-1").google.rating = { value: 4.7, evidence: null };
  assert.equal(statusOf(biz(c, "s-1").google.rating, ASOF), "indicative");
  assert.equal(sev(c, "s-1.google.rating.evidence"), "block");
  assert.equal(analyse(c, ASOF).ratingRank, null);
});

test("owner_supplied and third_party_page evidence is indicative, never used in analysis", () => {
  for (const method of ["owner_supplied", "third_party_page"] as const) {
    const c = makeCase();
    biz(c, "c-1").google.rating.evidence!.method = method;
    assert.equal(statusOf(biz(c, "c-1").google.rating, ASOF), "indicative");
    assert.equal(analyse(c, ASOF).comparators, 2);
    assert.equal(find(runChecks(c, ASOF), "competitors.min")?.severity, "block");
  }
  const c = makeCase();
  biz(c, "s-1").google.rating.evidence!.method = "owner_supplied";
  assert.ok(find(runChecks(c, ASOF), "subject.core"));
});

test("public_register evidence counts as verified", () => {
  const m = observed(4.5, BY, "https://x.test", AT);
  m.evidence!.method = "public_register";
  assert.equal(statusOf(m, ASOF), "verified");
});

test("statusOf: undefined metric, null value and undefined value are unavailable", () => {
  assert.equal(statusOf(undefined, ASOF), "unavailable");
  assert.equal(statusOf(unavailable<number>("x"), ASOF), "unavailable");
  assert.equal(statusOf({ value: undefined as unknown as null, evidence: null }, ASOF), "unavailable");
  assert.equal(verified(unavailable<number>("x"), ASOF), null);
});

test("a value of 0 is a value: verified zero is kept, null is not turned into it", () => {
  const z = observed(0, BY, "https://x.test", AT);
  assert.equal(verified(z, ASOF), 0);
  assert.equal(verified(unavailable<number>("x"), ASOF), null);
});

test("subject with no figures at all produces no opportunity and no ratings", () => {
  const c = makeCase({ subject: { rating: null, count: null, newest: null, tenth: null, low: null, replies: null, lowUn: null } });
  const a = analyse(c, ASOF);
  assert.deepEqual(a.opportunities, []);
  assert.equal(a.ratingRank, null);
  assert.equal(a.countRank, null);
  assert.equal(a.volumeShare, null);
  assert.ok(a.notAssessed.some((s) => /newest review/.test(s)));
});

// ---------------------------------------------------------------- 3. staleness
test("evidence older than freshDays is stale; exactly freshDays old is still verified", () => {
  const m = (d: number) => observed(4.5, BY, "https://x.test", daysBefore(d));
  assert.equal(PROTOCOL.freshDays, 14);
  assert.equal(statusOf(m(0), ASOF), "verified");
  assert.equal(statusOf(m(PROTOCOL.freshDays), ASOF), "verified");
  assert.equal(statusOf(m(PROTOCOL.freshDays + 1), ASOF), "stale");
  assert.equal(statusOf(m(60), ASOF), "stale");
});

test("stale subject rating: block flag, subject.core, removed from analysis", () => {
  const c = makeCase({ subject: { rating: 4.0, at: daysBefore(20) } });
  const flags = runChecks(c, ASOF);
  assert.equal(find(flags, "s-1.google.rating.stale")?.severity, "block");
  assert.equal(find(flags, "s-1.google.reviewCount.stale")?.severity, "block");
  assert.ok(find(flags, "subject.core"));
  assert.equal(readiness(c, ASOF).canIssue, false);
  const a = analyse(c, ASOF);
  assert.equal(a.rows[0].rating, null);
  assert.equal(a.rows[0].reviewCount, null);
  assert.equal(a.ratingRank, null);
  assert.equal(a.ratingGap, null);
  assert.equal(statusOf(biz(c, "s-1").google.rating, ASOF), "stale");
});

test("stale review count alone blocks issue", () => {
  const c = makeCase();
  biz(c, "s-1").google.reviewCount = observed(100, BY, "https://x.test", daysBefore(30));
  assert.equal(sev(c, "s-1.google.reviewCount.stale"), "block");
  assert.equal(readiness(c, ASOF).canIssue, false);
});

test("stale competitor rating: block, excluded from analysis, leaves too few competitors", () => {
  const c = makeCase();
  biz(c, "c-1").google.rating = observed(1.0, BY, "https://x.test", daysBefore(40));
  assert.equal(sev(c, "c-1.google.rating.stale"), "block");
  assert.ok(find(runChecks(c, ASOF), "competitors.min"));
  const a = analyse(c, ASOF);
  assert.equal(a.comparators, 2);
  assert.equal(a.ratingMedian, 4.8); // the stale 1.0 does not drag the median
});

test("stale secondary metric (recentLow) is only a warning, and drops out of analysis", () => {
  const c = makeCase({ subject: { low: 4 } });
  biz(c, "s-1").google.recentLow = observed(4, BY, "https://x.test", daysBefore(30));
  assert.equal(sev(c, "s-1.google.recentLow.stale"), "warn");
  assert.equal(readiness(c, ASOF).canIssue, false);
  const a = analyse(c, ASOF);
  assert.ok(!a.opportunities.some((o) => o.id === "low_share"));
  assert.ok(a.notAssessed.some((s) => /share of low reviews/.test(s)));
  c.acknowledged.push("s-1.google.recentLow.stale");
  assert.equal(readiness(c, ASOF).canIssue, true);
});

// ---------------------------------------------------------------- 4. flag severities
test("future-dated evidence is a blocking flag", () => {
  const c = makeCase({ subject: { at: "2026-12-09T09:00:00+11:00" } });
  assert.equal(sev(c, "s-1.google.rating.future"), "block");
  assert.equal(readiness(c, ASOF).canIssue, false);
});

// Defence in depth: statusOf is the only gate analyse() reads through.
test("future-dated evidence is not treated as verified by statusOf/analyse", () => {
  const c = makeCase({ subject: { rating: 3.0, at: "2026-12-20T09:00:00+11:00" } });
  assert.notEqual(statusOf(biz(c, "s-1").google.rating, ASOF), "verified");
  assert.equal(analyse(c, ASOF).rows[0].rating, null);
});

test("evidence 14 days and 1 hour old is older than freshDays and must not be verified", () => {
  const m = observed(4.5, BY, "https://x.test", daysBefore(14 + 1 / 24));
  assert.equal(statusOf(m, ASOF), "stale");
});

test("invalid ratings 0.9, 5.1, 0, negative, 4.25 each block", () => {
  for (const bad of [0.9, 5.1, 0, -4, 6, 4.25, Number.NaN, Number.POSITIVE_INFINITY]) {
    const c = makeCase({ subject: { rating: bad } });
    assert.equal(sev(c, "s-1.rating.range"), "block", String(bad));
    assert.equal(readiness(c, ASOF).canIssue, false, String(bad));
  }
});

test("valid ratings 1.0 to 5.0 in 0.1 steps raise no range flag", () => {
  for (let i = 10; i <= 50; i++) {
    const c = makeCase({ subject: { rating: i / 10 } });
    assert.equal(find(runChecks(c, ASOF), "s-1.rating.range"), undefined, String(i / 10));
  }
});

test("non-numeric rating (string 'abc') is blocked", () => {
  const c = makeCase();
  biz(c, "s-1").google.rating.value = "abc" as unknown as number;
  assert.equal(sev(c, "s-1.rating.range"), "block");
});

test("numeric string rating '4.3' is blocked as not a number", () => {
  const c = makeCase();
  biz(c, "s-1").google.rating.value = "4.3" as unknown as number;
  assert.equal(sev(c, "s-1.rating.range"), "block");
});

test("boolean rating is blocked as not a number", () => {
  const c = makeCase();
  biz(c, "s-1").google.rating.value = true as unknown as number;
  assert.equal(sev(c, "s-1.rating.range"), "block");
});

test("negative, fractional and non-numeric review counts block", () => {
  for (const bad of [-1, 3.5, Number.NaN, "12" as unknown as number]) {
    const c = makeCase({ subject: { count: bad } });
    assert.equal(sev(c, "s-1.count.range"), "block", String(bad));
    assert.equal(readiness(c, ASOF).canIssue, false);
  }
});

test("rating present with count zero blocks", () => {
  const c = makeCase({ subject: { count: 0 } });
  assert.equal(sev(c, "s-1.rating.nocount"), "block");
});

test("rating present with count missing blocks", () => {
  const c = makeCase({ subject: { count: null } });
  assert.equal(sev(c, "s-1.count.missing"), "block");
  assert.ok(find(runChecks(c, ASOF), "subject.core"));
});

test("rating missing with count present: blocked via subject.core, no spurious count flag", () => {
  const flags = runChecks(makeCase({ subject: { rating: null } }), ASOF);
  assert.ok(find(flags, "subject.core"));
  assert.equal(find(flags, "s-1.count.missing"), undefined);
});

test("impossible recent-window counts block", () => {
  const cases: [string, Parameters<typeof makeCase>[0], string][] = [
    ["recentLow 11", { subject: { low: 11, lowUn: 0 } }, "s-1.recent.low reviews"],
    ["recentReplies 12", { subject: { replies: 12 } }, "s-1.recent.owner replies"],
    ["recentLowUnanswered 11", { subject: { low: 2, lowUn: 11 } }, "s-1.recent.unanswered low reviews"],
    ["negative low", { subject: { low: -1 } }, "s-1.recent.low reviews"],
    ["fractional replies", { subject: { replies: 2.5 } }, "s-1.recent.owner replies"],
    ["unanswered > low", { subject: { low: 2, lowUn: 3 } }, "s-1.recent.lowun"],
    ["answered lows exceed replies", { subject: { low: 5, lowUn: 0, replies: 4 } }, "s-1.recent.replies"],
  ];
  for (const [name, opts, id] of cases) {
    const c = makeCase(opts);
    assert.equal(sev(c, id), "block", name);
    assert.equal(readiness(c, ASOF).canIssue, false, name);
  }
});

test("recent-window counts cannot exceed the number of reviews the listing has", () => {
  const c = makeCase({ subject: { count: 4, low: 5, lowUn: 0, replies: 1 } });
  assert.equal(sev(c, "s-1.recent.low reviews"), "block");
  const ok = makeCase({ subject: { count: 4, low: 4, lowUn: 0, replies: 4 } });
  assert.equal(find(runChecks(ok, ASOF), "s-1.recent.low reviews"), undefined);
});

test("boundary: recentLow 10 of 10 with 10 replies is allowed", () => {
  const c = makeCase({ subject: { low: 10, lowUn: 0, replies: 10 } });
  assert.equal(readiness(c, ASOF).blocks.length, 0);
});

test("duplicate businesses block: same name+suburb, same url, same placeId", () => {
  const sameName = makeCase();
  biz(sameName, "c-2").name = "competitor 1 plumbing!";
  assert.equal(sev(sameName, "c-2.duplicate"), "block");

  const sameUrl = makeCase();
  biz(sameUrl, "c-2").listingUrl = biz(sameUrl, "c-1").listingUrl;
  assert.equal(sev(sameUrl, "c-2.duplicate"), "block");

  const samePid = makeCase();
  biz(samePid, "c-1").placeId = biz(samePid, "c-3").placeId = "ChIJabc";
  assert.equal(sev(samePid, "c-3.duplicate"), "block");

  const competitorIsSubject = makeCase();
  biz(competitorIsSubject, "c-1").name = biz(competitorIsSubject, "s-1").name;
  assert.equal(sev(competitorIsSubject, "c-1.duplicate"), "block");
  assert.equal(readiness(competitorIsSubject, ASOF).canIssue, false);
});

test("zero subjects blocks; two subjects blocks", () => {
  const none = makeCase({ businesses: [competitor(1), competitor(2), competitor(3)] });
  assert.equal(sev(none, "subject.count"), "block");
  assert.equal(readiness(none, ASOF).canIssue, false);

  const two = makeCase();
  two.businesses.push({ ...subject(), id: "s-2", name: "Another Subject", listingUrl: "https://www.google.com/maps/search/other", suburb: "Elsewhere" });
  assert.equal(sev(two, "subject.count"), "block");
  assert.match(find(runChecks(two, ASOF), "subject.count")!.message, /found 2/);
});

test("analyse/buildReport on a case with zero subjects fails safely instead of throwing", () => {
  const none = makeCase({ businesses: [competitor(1), competitor(2), competitor(3)] });
  // Failing safely means a named error with a message fit for the operator, not a TypeError.
  assert.throws(() => buildReport(none, ASOF), { name: "BenchmarkError", message: /exactly one subject/ });
});

test("fewer than minCompetitors verified competitors blocks (0, 1, 2) and exactly 3 passes", () => {
  assert.equal(PROTOCOL.minCompetitors, 3);
  for (const n of [0, 1, 2]) {
    const c = makeCase({ comps: Array.from({ length: n }, () => ({})) });
    assert.equal(sev(c, "competitors.min"), "block", `n=${n}`);
    assert.match(find(runChecks(c, ASOF), "competitors.min")!.message, new RegExp(`Only ${n} competitor`));
  }
  assert.equal(find(runChecks(makeCase({ comps: [{}, {}, {}] }), ASOF), "competitors.min"), undefined);
});

test("competitors whose figures are unverified do not count towards the minimum", () => {
  const c = makeCase({ comps: [{}, {}, {}, { rating: null }] });
  assert.equal(find(runChecks(c, ASOF), "competitors.min"), undefined); // 3 usable of 4
  const c2 = makeCase({ comps: [{}, {}, { rating: null }] });
  assert.equal(sev(c2, "competitors.min"), "block");
});

test("identity not confirmed blocks, for subject and competitor", () => {
  const c = makeCase();
  biz(c, "s-1").identity.confirmed = false;
  biz(c, "c-3").identity.confirmed = false;
  assert.equal(sev(c, "s-1.identity"), "block");
  assert.equal(sev(c, "c-3.identity"), "block");
  assert.equal(readiness(c, ASOF).canIssue, false);
});

test("missing operator, search query, listing url and business name block", () => {
  const c = makeCase();
  c.operator = "  ";
  c.searchQuery = "";
  biz(c, "c-1").listingUrl = "";
  biz(c, "c-2").name = "";
  const flags = runChecks(c, ASOF);
  for (const id of ["operator.missing", "search.missing", "c-1.url", "c-2.name"]) assert.equal(find(flags, id)?.severity, "block", id);
});

test("warnings: no selection reason, too many competitors, tiny review count, few reviews read for themes", () => {
  const c = makeCase({ comps: [{}, {}, {}, {}, {}, {}] });
  delete biz(c, "c-1").selection;
  biz(c, "c-2").google.reviewCount = observed(4, BY, biz(c, "c-2").listingUrl, AT);
  biz(c, "s-1").themes = { reviewsRead: 3, praise: [], complaints: ["Late"], evidence: null };
  const flags = runChecks(c, ASOF);
  for (const id of ["c-1.selection", "c-2.count.small", "s-1.themes.few"]) assert.equal(find(flags, id)?.severity, "warn", id);
  // More competitors than the report holds is no longer a warning to wave through: it would run past five pages.
  assert.equal(find(flags, "competitors.max")?.severity, "block");
  assert.equal(readiness(c, ASOF).canIssue, false);
});

test("info flag for a platform conflict never blocks", () => {
  const c = sampleCase();
  const f = find(runChecks(c, ASOF), "s-sample.other.0.conflict");
  assert.equal(f?.severity, "info");
  assert.equal(readiness(c, ASOF).canIssue, true);
});

// ---------------------------------------------------------------- 5. acknowledgement
test("a warning blocks issue until its id is in acknowledged", () => {
  const c = makeCase();
  delete biz(c, "c-1").selection;
  let r = readiness(c, ASOF);
  assert.equal(r.canIssue, false);
  assert.deepEqual(r.openWarnings.map((f) => f.id), ["c-1.selection"]);
  assert.equal(r.blocks.length, 0);

  c.acknowledged = ["c-1.selection"];
  r = readiness(c, ASOF);
  assert.equal(r.canIssue, true);
  assert.equal(r.openWarnings.length, 0);
  assert.ok(find(r.flags, "c-1.selection"), "the flag is still reported, just acknowledged");
});

test("acknowledging an unrelated id does nothing", () => {
  const c = makeCase();
  delete biz(c, "c-1").selection;
  c.acknowledged = ["c-2.selection", "nonsense"];
  assert.equal(readiness(c, ASOF).canIssue, false);
});

test("blocking flags cannot be acknowledged away", () => {
  const c = makeCase({ subject: { rating: null } });
  const blockIds = readiness(c, ASOF).blocks.map((f) => f.id);
  assert.ok(blockIds.length > 0);
  c.acknowledged = [...blockIds];
  const r = readiness(c, ASOF);
  assert.equal(r.canIssue, false);
  assert.deepEqual(r.blocks.map((f) => f.id), blockIds);
});

test("acknowledging a warning does not help while a block is present", () => {
  const c = makeCase({ subject: { low: 11, lowUn: 0 } });
  delete biz(c, "c-1").selection;
  c.acknowledged = ["c-1.selection"];
  const r = readiness(c, ASOF);
  assert.equal(r.openWarnings.length, 0);
  assert.equal(r.canIssue, false);
});

test("operator note with a figure not in the verified data blocks issue; it cannot be acknowledged", () => {
  const c = makeCase({ extra: { operatorNote: "They have done 250 jobs this year." } });
  const f = find(runChecks(c, ASOF), "note.numbers");
  assert.equal(f?.severity, "block");
  assert.match(f!.message, /figure or a percentage/);
  assert.equal(readiness(c, ASOF).canIssue, false);
  c.acknowledged = ["note.numbers"];
  assert.equal(readiness(c, ASOF).canIssue, false);
});

test("operator note may not carry any figure, even one that is in the verified data", () => {
  // A verified token can be reused for a different claim ("41" inside "41,212"), so the note carries no figures at all.
  for (const note of ["Rated 4.7 from 100 reviews.", "97% of customers recommend them.", "They hold 41,212 reviews.", "Rated ４.７ on Google."]) {
    const c = makeCase({ extra: { operatorNote: note } });
    assert.equal(find(runChecks(c, ASOF), "note.numbers")?.severity, "block", note);
  }
  const plain = makeCase({ extra: { operatorNote: "The owner replies quickly and the recent reviews are warm." } });
  assert.equal(readiness(plain, ASOF).canIssue, true);
});

test("operator note with a quantity in words needs the operator to confirm it", () => {
  const c = makeCase({ extra: { operatorNote: "Your real rating is four point nine from two thousand reviews." } });
  assert.equal(find(runChecks(c, ASOF), "note.quantities")?.severity, "warn");
  assert.equal(readiness(c, ASOF).canIssue, false);
});

test("operator note may only cite VERIFIED figures, not stale or unverified ones", () => {
  const c = makeCase({ extra: { operatorNote: "They had 4.0 stars last year." } });
  biz(c, "c-1").google.rating = observed(4.0, BY, "https://x.test", daysBefore(200));
  assert.equal(sev(c, "note.numbers"), "block");
});

test("metrics typed as Metric<T> never mutate: runChecks and analyse do not modify the case", () => {
  const c = sampleCase();
  const before = clone(c);
  runChecks(c, ASOF);
  analyse(c, ASOF);
  buildReport(c, ASOF);
  assert.deepEqual(c, before);
});
