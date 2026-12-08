import test from "node:test";
import assert from "node:assert/strict";
import { readiness, runChecks } from "../../src/lib/benchmark/checks";
import { buildReport, verifyReport } from "../../src/lib/benchmark/report";
import { listingUrlFor, remainingMinutes, worksheet } from "../../src/lib/benchmark/protocol";
import { newBusiness, newCase, observed } from "../../src/lib/benchmark/builders";
import { ASOF, BY, biz, clone, daysBefore, find, makeCase, sampleCase } from "./helpers";

// ---------------------------------------------------------------- 9. verifyReport
test("verifyReport: a clean report returns []", () => {
  assert.deepEqual(verifyReport(buildReport(sampleCase(), ASOF)), []);
});

test("verifyReport catches an invented figure injected into the summary", () => {
  const rep = buildReport(sampleCase(), ASOF);
  rep.summary.push("Customers leave 999 reviews a year.");
  assert.deepEqual(verifyReport(rep), [{ sentence: "Customers leave 999 reviews a year.", figure: "999" }]);
});

test("verifyReport catches invented figures in findings, recommendations, becauses and the opportunities note", () => {
  const rep = buildReport(sampleCase(), ASOF);
  rep.findings[0].finding += " Competitors average 4.99 stars.";
  rep.findings[1].why = "Raises revenue by 37%.";
  rep.recommendations[0].detail += " Expect 123 more reviews.";
  rep.recommendations[1].because.push("a made-up 88 point gap");
  rep.opportunitiesNote = "We found 77 gaps.";
  const figs = verifyReport(rep).map((b) => b.figure).sort();
  assert.deepEqual(figs, ["123", "37%", "4.99", "77", "88"].sort()); // a percentage is read whole
});

test("verifyReport allows figures that are verified evidence (rating, count, medians, rank positions)", () => {
  const rep = buildReport(sampleCase(), ASOF);
  rep.summary.push("It holds 4.3 stars, 41 reviews; the middle rating is 4.7 and the middle count is 154.5; reply median 7.5; ranked 4th.");
  assert.deepEqual(verifyReport(rep), []);
});

test("verifyReport rejects a figure that only exists in stale or unverified evidence", () => {
  const c = makeCase({ subject: { low: 2, lowUn: 1 } });
  biz(c, "c-1").google.rating = observed(3.7, BY, "https://x.test", daysBefore(100)); // stale
  const rep = buildReport(c, ASOF);
  rep.summary.push("One competitor sits at 3.7.");
  assert.deepEqual(verifyReport(rep).map((b) => b.figure), ["3.7"]);
});

test("an invented figure in operatorNote blocks issue and cannot be acknowledged away", () => {
  const c = sampleCase();
  c.operatorNote = "They told me they get 500 enquiries a month and rank 1st on Google.";
  const f = find(runChecks(c, ASOF), "note.numbers");
  assert.equal(f?.severity, "block");
  assert.match(f!.message, /figure or a percentage/);
  assert.equal(readiness(c, ASOF).canIssue, false);
  const rep = buildReport(c, ASOF);
  assert.equal(rep.operatorNote, c.operatorNote);
  assert.equal(rep.draft, true);
  assert.ok(rep.flagsOpen.some((x) => x.id === "note.numbers"));
  // The independent verifier reads the note too.
  assert.ok(verifyReport(rep).some((x) => x.figure === "500"));
  c.acknowledged = ["note.numbers"];
  assert.equal(readiness(c, ASOF).canIssue, false);
});

test("operatorNote with no figures raises nothing; blank note is ignored", () => {
  const c = sampleCase();
  c.operatorNote = "  Friendly team, tidy work.  ";
  assert.equal(find(runChecks(c, ASOF), "note.numbers"), undefined);
  assert.equal(buildReport(c, ASOF).operatorNote, "Friendly team, tidy work.");
  c.operatorNote = "   ";
  assert.equal(buildReport(c, ASOF).operatorNote, "");
});

test("verifyReport catches an invented ordinal rank such as '99th'", () => {
  const rep = buildReport(sampleCase(), ASOF);
  rep.summary.push("It is ranked 99th in Australia.");
  assert.ok(verifyReport(rep).length > 0);
});

test("verifyReport catches an invented figure in an operatorNote that has been acknowledged", () => {
  const c = sampleCase();
  c.operatorNote = "We saw 500 enquiries a month.";
  c.acknowledged = ["note.numbers"];
  assert.ok(verifyReport(buildReport(c, ASOF)).length > 0);
});

test("report marks itself draft and lists open flags when not issuable; issuable report is not a draft", () => {
  const ok = buildReport(sampleCase(), ASOF);
  assert.equal(ok.draft, false);
  assert.deepEqual(ok.flagsOpen, []);
  const bad = makeCase({ subject: { rating: null } });
  const rep = buildReport(bad, ASOF);
  assert.equal(rep.draft, true);
  assert.ok(rep.flagsOpen.length > 0);
  assert.ok(rep.flagsOpen.every((f) => f.severity !== "info"));
});

test("report evidence table shows unavailable subject metrics as 'Not available', never as a number", () => {
  const rep = buildReport(makeCase({ subject: { rating: null, count: null, replies: null } }), ASOF);
  for (const m of ["Google rating", "Google review count", "Owner replies, last 10"]) {
    const row = rep.evidence.find((e) => e.isSubject && e.metric === m)!;
    assert.match(row.value, /^Not available/, m);
    assert.equal(row.status, "unavailable");
  }
  assert.equal(rep.rows[0].rating, null);
  assert.equal(rep.rows[0].reviewCount, null);
  assert.equal(rep.recent?.replies ?? null, null);
});

test("report row for stale subject figure is null and the evidence row is marked stale", () => {
  const c = makeCase({ subject: { rating: 4.0, at: daysBefore(30) } });
  const rep = buildReport(c, ASOF);
  assert.equal(rep.rows[0].rating, null);
  assert.equal(rep.keyFigures[0].value, "n/a");
  assert.equal(rep.evidence.find((e) => e.isSubject && e.metric === "Google rating")!.status, "stale");
  assert.equal(rep.matrix[0].cells[0].status, "stale");
});

test("report matrix distinguishes 'not collected' competitor columns from unavailable ones", () => {
  const rep = buildReport(makeCase(), ASOF);
  const comp = rep.matrix.find((m) => !m.isSubject)!;
  assert.deepEqual(comp.cells.map((x) => x.status), ["verified", "verified", "verified", "not_collected", "not_collected", "unavailable", "not_collected"]);
  assert.equal(comp.cells[5].text, "n/a");
  assert.equal(rep.matrix[0].isSubject, true);
});

// ---------------------------------------------------------------- 10. worksheet / remainingMinutes
const request = { businessName: "Empty Co", suburb: "Testville", industry: "Plumbing", receivedAt: ASOF, channel: "test" as const };

test("newCase: draft, one subject, nothing recorded, search query derived", () => {
  const c = newCase(request, BY, ASOF);
  assert.equal(c.status, "draft");
  assert.equal(c.businesses.length, 1);
  assert.equal(c.businesses[0].role, "subject");
  assert.equal(c.searchQuery, "plumbing Testville");
  assert.match(c.id, /^RB-20261208-[A-Z0-9]{4}$/);
  for (const m of Object.values(c.businesses[0].google)) {
    assert.equal(m.value, null);
    assert.equal(m.evidence, null);
  }
  assert.deepEqual(c.acknowledged, []);
});

test("an empty new case cannot be issued, and its report shows nothing invented", () => {
  const c = newCase(request, BY, ASOF);
  const r = readiness(c, ASOF);
  assert.equal(r.canIssue, false);
  for (const id of [`${c.businesses[0].id}.identity`, `${c.businesses[0].id}.url`, "subject.core", "competitors.min"]) assert.ok(find(r.flags, id)?.severity === "block", id);
  const rep = buildReport(c, ASOF);
  assert.equal(rep.draft, true);
  assert.equal(rep.keyFigures[0].value, "n/a");
  assert.equal(rep.keyFigures[1].value, "n/a");
  assert.deepEqual(rep.opportunities, []);
  assert.deepEqual(verifyReport(rep), []);
});

test("worksheet for an empty case lists identity and every required item for subject and competitors as outstanding", () => {
  const c = newCase(request, BY, ASOF);
  for (let i = 1; i <= 3; i++) c.businesses.push(newBusiness("competitor", `Rival ${i}`, "Testville"));
  const items = worksheet(c, ASOF);
  assert.equal(items.length, 8 + 3 * 5);
  assert.ok(items.every((i) => i.status === "unavailable"));
  const subj = items.filter((i) => i.role === "subject");
  assert.deepEqual(subj.map((i) => i.key), ["identity", "google.rating", "google.reviewCount", "google.newestReviewAge", "google.tenthReviewAge", "google.recentLow", "google.recentReplies", "google.recentLowUnanswered"]);
  assert.deepEqual(subj.filter((i) => i.required).map((i) => i.key), ["identity", "google.rating", "google.reviewCount", "google.newestReviewAge", "google.recentLow", "google.recentReplies", "google.recentLowUnanswered"]);
  for (const rival of c.businesses.slice(1)) {
    const mine = items.filter((i) => i.businessId === rival.id);
    assert.deepEqual(mine.map((i) => i.key), ["identity", "google.rating", "google.reviewCount", "google.newestReviewAge", "google.recentReplies"]);
    assert.deepEqual(mine.filter((i) => i.required).map((i) => i.key), ["identity", "google.rating", "google.reviewCount"]);
  }
  assert.ok(items.every((i) => i.instruction.length > 0 && i.openUrl.startsWith("https://www.google.com/maps/")));
});

test("remainingMinutes for an empty subject-only case is the sum of the per-item estimates", () => {
  const c = newCase(request, BY, ASOF);
  assert.equal(remainingMinutes(worksheet(c, ASOF)), 6); // 1.5+.3+.2+.7+.6+1.2+1.0+.5
  const withRivals = clone(c);
  for (let i = 1; i <= 3; i++) withRivals.businesses.push(newBusiness("competitor", `Rival ${i}`, "Testville"));
  assert.equal(remainingMinutes(worksheet(withRivals, ASOF)), 18); // 6.0 + 3 x 3.7 = 17.1, rounded up so outstanding work never shows as less than it is
});

test("remainingMinutes is 0 when everything is verified, and worksheet has no identity items", () => {
  const items = worksheet(sampleCase(), ASOF);
  assert.ok(items.length > 0);
  assert.ok(items.every((i) => i.status === "verified"), JSON.stringify(items.filter((i) => i.status !== "verified").map((i) => i.key)));
  assert.ok(!items.some((i) => i.key === "identity"));
  assert.equal(remainingMinutes(items), 0);
  assert.equal(remainingMinutes([]), 0);
});

test("remainingMinutes counts stale and unconfirmed-identity items as outstanding", () => {
  const stale = sampleCase();
  const later = "2026-12-30T10:00:00+11:00";
  const items = worksheet(stale, later);
  assert.ok(items.every((i) => i.status === "stale"));
  assert.ok(remainingMinutes(items) > 10);

  const unconfirmed = sampleCase();
  biz(unconfirmed, "c-1").identity.confirmed = false;
  const it = worksheet(unconfirmed, ASOF);
  assert.deepEqual(it.filter((i) => i.status !== "verified").map((i) => i.key), ["identity"]);
  assert.equal(remainingMinutes(it), 2); // 1.5, rounded up
});

test("worksheet marks a half-done business: verified items drop out of the minutes", () => {
  const c = newCase(request, BY, ASOF);
  const s = c.businesses[0];
  s.identity.confirmed = true;
  s.google.rating = observed(4.5, BY, "https://x.test", ASOF);
  s.google.reviewCount = observed(20, BY, "https://x.test", ASOF);
  const items = worksheet(c, ASOF);
  assert.deepEqual(items.filter((i) => i.status === "verified").map((i) => i.key), ["google.rating", "google.reviewCount"]);
  assert.equal(remainingMinutes(items), 4); // .7+.6+1.2+1.0+.5 = 4.0
});

test("remainingMinutes never reports 0 while required work is outstanding", () => {
  const c = sampleCase();
  c.businesses[0].google.rating = { value: null, evidence: null };
  const items = worksheet(c, ASOF);
  assert.equal(items.filter((i) => i.status !== "verified").length, 1);
  assert.ok(remainingMinutes(items) > 0);
});

test("listingUrlFor: stored link wins, then place id, then a name search; never empty", () => {
  assert.equal(listingUrlFor({ listingUrl: "https://g.test/x", placeId: "abc", name: "N", suburb: "S" }), "https://g.test/x");
  assert.equal(listingUrlFor({ listingUrl: "", placeId: "abc", name: "N", suburb: "S" }), "https://www.google.com/maps/place/?q=place_id:abc");
  assert.equal(listingUrlFor({ listingUrl: "", name: "Fix It & Co", suburb: "Marrickville" }), "https://www.google.com/maps/search/Fix%20It%20%26%20Co%20Marrickville");
});

// ---------------------------------------------------------------- 13. rules added after the design and fact reviews
test("the ten-review strip is only built when all three counts are verified", () => {
  assert.ok(buildReport(sampleCase(), ASOF).recent, "the sample has all three counts");
  for (const key of ["recentLow", "recentReplies", "recentLowUnanswered"] as const) {
    const c = sampleCase();
    c.businesses[0].google[key] = { value: null, evidence: null, unavailableReason: "not counted" };
    assert.equal(buildReport(c, ASOF).recent, null, `${key} missing: no strip, never a zero`);
  }
});

test("every recommendation reason is a figure-specific phrase that passes verifyReport", () => {
  const rep = buildReport(sampleCase(), ASOF);
  const reasons = rep.recommendations.flatMap((r) => r.because);
  assert.ok(reasons.length >= 3);
  assert.ok(reasons.some((b) => /\d/.test(b)), "reasons carry the figures they rest on");
  assert.deepEqual(verifyReport(rep), []);
});

test("each finding on the findings page maps to a numbered step", () => {
  const rep = buildReport(sampleCase(), ASOF);
  for (const o of rep.opportunities) {
    const needle = o.because ?? `${o.title.charAt(0).toLowerCase()}${o.title.slice(1)}`;
    assert.ok(rep.recommendations.some((r) => r.because.includes(needle)), `no step answers "${o.title}"`);
  }
});

test("the evidence matrix carries a link and a read time for every business", () => {
  const rep = buildReport(sampleCase(), ASOF);
  assert.equal(rep.matrix.length, 5);
  for (const m of rep.matrix) {
    assert.match(m.url ?? "", /^https:\/\//);
    assert.match(m.recordedAt, /2026/);
  }
});

test("report copy uses plain hyphens only, no en or em dashes", () => {
  const rep = buildReport(sampleCase(), ASOF);
  assert.doesNotMatch(JSON.stringify(rep), /[–—]/);
});
