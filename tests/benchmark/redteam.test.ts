/**
 * Tests written from the technical red-team review (sprint/reviews/technical-red-team.md).
 * Each one reproduces an attack that used to put an unverified or invented figure into a
 * final report, or that broke the tool, and asserts that it is now refused.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { analyse } from "../../src/lib/benchmark/analyse";
import { observed } from "../../src/lib/benchmark/builders";
import { readiness, runChecks } from "../../src/lib/benchmark/checks";
import { renderBenchmarkPdf } from "../../src/lib/benchmark/pdf/render";
import { PROTOCOL, statusOf } from "../../src/lib/benchmark/protocol";
import { buildReport, verifyReport } from "../../src/lib/benchmark/report";
import { parseBenchmarkCase } from "../../src/lib/benchmark/validate";
import type { BenchmarkCase, Metric } from "../../src/lib/benchmark/types";
import { ASOF, AT, BY, ROOT, biz, clone, find, makeCase, sampleCase } from "./helpers";

const TMP = "/tmp/claude-0/s/975881066397/scratchpad/tests";
mkdirSync(TMP, { recursive: true });
const hasPoppler = spawnSync("pdfinfo", ["-v"]).error === undefined;
const pdfText = (file: string) => spawnSync("pdftotext", [file, "-"], { encoding: "utf8" }).stdout;
const cli = (...args: string[]) => spawnSync("npx", ["tsx", "scripts/benchmark.tsx", ...args], { cwd: ROOT, encoding: "utf8", timeout: 170_000 });
const blocks = (c: BenchmarkCase) => readiness(c, ASOF).blocks.map((f) => f.id);
const allText = (c: BenchmarkCase) => JSON.stringify(buildReport(c, ASOF));
const comps = (...ratings: number[]) => ratings.map((rating) => ({ rating }));

/** The sample with every observation re-dated to an hour ago, for code that reads the real clock. */
function freshSample(): BenchmarkCase {
  const now = new Date(Date.now() - 3_600_000).toISOString();
  return JSON.parse(JSON.stringify(sampleCase(), (k, v) => (k === "observedAt" ? now : v)));
}
async function post(body: unknown, headers: Record<string, string> = { "content-type": "application/json" }) {
  const { POST } = await import("../../src/app/workspace/benchmarks/pdf/route");
  return POST(new Request("http://localhost/workspace/benchmarks/pdf", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }));
}

// ---------------------------------------------------------------- 1. themes need evidence
test("review themes without evidence are never printed and block issue", () => {
  const c = sampleCase();
  c.businesses[0].themes = { reviewsRead: 10, praise: ["Friendly on the phone"], complaints: ["Slow call-backs"], evidence: null };
  assert.ok(blocks(c).includes("s-sample.themes.evidence"));
  const rep = buildReport(c, ASOF);
  assert.equal(rep.themes, null);
  assert.doesNotMatch(JSON.stringify(rep.findings), /slow call-backs/i);
});

test("review themes read long ago are not reported as recent", () => {
  const c = sampleCase();
  c.businesses[0].themes!.evidence!.observedAt = "2024-01-01T00:00:00Z";
  assert.ok(blocks(c).includes("s-sample.themes.evidence"));
  assert.equal(buildReport(c, ASOF).themes, null);
});

test("an impossible count of reviews read, or a figure inside a theme, blocks issue", () => {
  const many = sampleCase();
  many.businesses[0].themes!.reviewsRead = 500;
  assert.ok(blocks(many).includes("s-sample.themes.count"));
  assert.equal(buildReport(many, ASOF).themes, null);
  const moreThanExist = sampleCase();
  moreThanExist.businesses[0].themes!.reviewsRead = 60; // the sample listing has 41 reviews
  assert.ok(blocks(moreThanExist).includes("s-sample.themes.count"));
  const figure = sampleCase();
  figure.businesses[0].themes!.praise = ["Rated 4.9 by 2,000 happy customers"];
  assert.ok(blocks(figure).includes("s-sample.themes.figures"));
  assert.ok(verifyReport(buildReport(figure, ASOF)).length > 0, "the independent verifier reads theme lines too");
});

// ---------------------------------------------------------------- 2. what counts as evidence
test("evidence with a blank source, a blank observer or a link that is not https does not verify a figure", () => {
  for (const patch of [{ source: "" }, { source: "   " }, { observer: " " }, { url: "x" }, { url: "http://maps.google.com/x" }, { url: "javascript:alert(1)" }, { url: "https://nodot" }]) {
    const c = makeCase();
    Object.assign(biz(c, "s-1").google.rating.evidence!, patch);
    assert.equal(statusOf(biz(c, "s-1").google.rating, ASOF), "indicative", JSON.stringify(patch));
    assert.ok(blocks(c).includes("s-1.google.rating.evidence"), JSON.stringify(patch));
    assert.equal(analyse(c, ASOF).rows[0].rating, null, "an unverified rating never reaches the analysis");
  }
});

test("a Google figure recorded from somewhere other than the Google listing blocks issue", () => {
  const c = makeCase();
  biz(c, "c-1").google.rating.evidence!.source = "Birdeye aggregate page";
  assert.ok(blocks(c).includes("c-1.google.rating.source"));
});

test("a figure recorded by someone other than the named operator must be acknowledged", () => {
  const c = makeCase();
  biz(c, "c-2").google.reviewCount.evidence!.observer = "Intern Bob";
  const f = find(runChecks(c, ASOF), "c-2.google.reviewCount.observer");
  assert.equal(f?.severity, "warn");
  assert.equal(readiness(c, ASOF).canIssue, false);
});

// ---------------------------------------------------------------- 3. unknown keys
test("items the system does not record are refused, never printed", () => {
  const c = sampleCase() as unknown as { businesses: { google: Record<string, unknown>; listing: Record<string, unknown> }[] };
  const ev = sampleCase().businesses[0].google.rating.evidence;
  c.businesses[0].google["Industry awards won"] = { value: 12, evidence: ev };
  c.businesses[0].listing["Ranked number one in Sydney"] = { value: "Yes, 5.0 stars from 9,999 reviews", evidence: ev };
  const res = parseBenchmarkCase(c);
  assert.equal(res.ok, false);
  // Even if a caller skips the shape check, the engine reads fixed keys only.
  const asCase = c as unknown as BenchmarkCase;
  assert.ok(blocks(asCase).some((id) => id.endsWith(".unknown")));
  assert.doesNotMatch(allText(asCase), /awards won|Ranked number one|9,999/);
});

// ---------------------------------------------------------------- 4. the note, checked twice
test("the independent verifier refuses any numeral in the operator's note, in any script", () => {
  for (const note of ["97% of your customers recommend you.", "You hold 41,212 reviews.", "Rated ٤ stars.", "Top 3 in the area."]) {
    const c = sampleCase();
    c.operatorNote = note;
    assert.ok(verifyReport(buildReport(c, ASOF)).some((b) => b.sentence === note), note);
  }
});

// ---------------------------------------------------------------- 5. one median, printed one way
test("the competitor median is the same figure in the model, the findings and the steps", () => {
  const c = makeCase({ subject: { rating: 4.0 }, comps: comps(4.1, 4.3, 4.4, 4.9) }); // exact middle 4.35
  const a = analyse(c, ASOF);
  assert.equal(a.ratingMedian, 4.4);
  const gap = a.opportunities.find((o) => o.id === "rating_gap")!;
  assert.match(gap.finding, /is 4\.4\.$/);
  assert.match(gap.because!, /median of 4\.4$/);
  assert.equal(gap.title, "Your rating sits 0.4 below the group");
  assert.doesNotMatch(JSON.stringify(buildReport(c, ASOF).findings), /4\.3\b/);
  assert.deepEqual(verifyReport(buildReport(c, ASOF)), []);
});

test("an honest case whose median falls on a half is not refused", () => {
  for (const ratings of [[4.1, 4.2, 4.5, 4.9], [4.1, 4.3, 4.4, 4.9], [3.9, 4.0, 4.5, 4.6], [4.4, 4.5]]) {
    for (const mine of [3.6, 4.0, 4.2, 4.6, 5.0]) {
      const c = makeCase({ subject: { rating: mine }, comps: comps(...ratings, 4.8).slice(0, Math.max(3, ratings.length)) });
      assert.deepEqual(verifyReport(buildReport(c, ASOF)), [], `${mine} against ${ratings}`);
    }
  }
});

test("rounding the median up for display never creates a gap the exact figures do not support", () => {
  const c = makeCase({ subject: { rating: 2.7 }, comps: comps(1.9, 2.4, 3.3, 3.7) }); // exact middle 2.85, printed 2.9
  const a = analyse(c, ASOF);
  assert.equal(a.ratingMedian, 2.9);
  assert.equal(a.opportunities.some((o) => o.id === "rating_gap"), false);
});

// ---------------------------------------------------------------- 6. a draft cannot exhaust memory
test("a huge count is refused at the door, and an out-of-window count never reaches the review strip", async () => {
  const huge = sampleCase();
  huge.businesses[0].google.recentLowUnanswered.value = 3e8;
  assert.equal(parseBenchmarkCase(huge).ok, false);
  const big = sampleCase();
  big.businesses[0].google.recentLowUnanswered.value = 9_000_000;
  big.businesses[0].google.recentLow.value = 9_000_000;
  assert.equal(parseBenchmarkCase(big).ok, true);
  const rep = { ...buildReport(big, ASOF), draft: true };
  assert.equal(rep.recent, null);
  const started = Date.now();
  const pdf = await renderBenchmarkPdf(rep);
  assert.ok(pdf.length > 2000);
  assert.ok(Date.now() - started < 20_000);
});

// ---------------------------------------------------------------- 7. other platforms
test("a rating or count from another platform must be a real rating and a whole number", () => {
  const c = sampleCase();
  c.businesses[0].otherPlatforms![0].rating.value = -40;
  c.businesses[0].otherPlatforms![0].reviewCount.value = 5.5;
  const ids = blocks(c);
  assert.ok(ids.includes("s-sample.other.0.rating.range"));
  assert.ok(ids.includes("s-sample.other.0.count.range"));
  const named = sampleCase();
  named.businesses[0].otherPlatforms![0].platform = "ProductReview 5.0 from 900";
  assert.ok(blocks(named).includes("s-sample.other.0.name"));
});

// ---------------------------------------------------------------- 8. one business, three places
test("one competitor repeated under the same id cannot fill the group", () => {
  const c = sampleCase();
  c.businesses = [c.businesses[0], c.businesses[1], clone(c.businesses[1]), clone(c.businesses[1])];
  assert.equal(parseBenchmarkCase(c).ok, false);
  const ids = blocks(c);
  assert.ok(ids.some((id) => /^business\.\d+\.id$/.test(id)));
  assert.ok(ids.some((id) => id.endsWith(".duplicate")));
});

// ---------------------------------------------------------------- 9. and 13. and 28. the command line
test("CLI refuses a case with text where a figure belongs", { timeout: 180_000 }, () => {
  const c = sampleCase() as unknown as { businesses: { google: { newestReviewAge: { value: unknown } }; otherPlatforms: { reviewCount: { value: unknown } }[] }[] };
  c.businesses[0].otherPlatforms[0].reviewCount.value = "12,000 (est.)";
  c.businesses[0].google.newestReviewAge.value = "yesterday";
  const file = path.join(TMP, "rt-strings.json");
  const out = path.join(TMP, "rt-strings.pdf");
  writeFileSync(file, JSON.stringify(c));
  const r = cli("pdf", file, out, "--as-of", ASOF);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Not a valid benchmark case/);
});

test("CLI: malformed JSON, an unknown command and a missing output path each end with a plain message", { timeout: 180_000 }, () => {
  const bad = path.join(TMP, "rt-bad.json");
  writeFileSync(bad, "{ not json");
  const a = cli("check", bad);
  assert.equal(a.status, 2);
  assert.doesNotMatch(a.stderr, /\n\s+at /, "no stack trace");
  assert.equal(cli("frobnicate", path.join(ROOT, "data/benchmark/sample-illustrative.json")).status, 2);
  const noOut = cli("pdf", path.join(ROOT, "data/benchmark/sample-illustrative.json"), "--allow-draft", "--as-of", ASOF);
  assert.equal(noOut.status, 2);
  assert.match(noOut.stderr, /output path/);
});

test("CLI: a pinned date on a real case always gives a draft", { timeout: 180_000, skip: !hasPoppler }, () => {
  const c = sampleCase();
  delete c.illustrative;
  const file = path.join(TMP, "rt-pinned.json");
  const out = path.join(TMP, "rt-pinned.pdf");
  writeFileSync(file, JSON.stringify(c));
  const r = cli("pdf", file, out, "--as-of", ASOF);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\(DRAFT\)/);
  assert.match(pdfText(out), /DRAFT/);
});

// ---------------------------------------------------------------- 12. names with digits
test("a business whose name contains digits can still get a report", () => {
  for (const name of ["Corella 24-Hour Plumbing", "24/7 Plumbing Sydney", "1300 Blocked Drains"]) {
    const c = sampleCase();
    c.businesses[4].name = "Other Plumbing Co";
    c.businesses[0].name = name;
    assert.deepEqual(verifyReport(buildReport(c, ASOF)), [], name);
    assert.equal(readiness(c, ASOF).canIssue, true, name);
  }
});

// ---------------------------------------------------------------- 14. free text that is printed
test("figures in the operator name block; a name that reads as a claim must be acknowledged", () => {
  const c = sampleCase();
  c.operator = "Jane, rated 5.0 by 12,000 clients";
  assert.ok(blocks(c).includes("operator.figures"));
  const named = sampleCase();
  named.businesses[1].name = "Bellbird (really 2.1 stars, 9000 fake reviews)";
  assert.equal(find(runChecks(named, ASOF), `${named.businesses[1].id}.name.claim`)?.severity, "warn");
});

test("the reason a figure is missing is kept in the case file, not printed", () => {
  const c = sampleCase();
  c.businesses[0].otherPlatforms![0].reviewCount = { value: null, evidence: null, unavailableReason: "the page said 9,999 reviews but I do not believe it" };
  assert.doesNotMatch(allText(c), /9,999/);
});

// ---------------------------------------------------------------- 15. method statements
test("competitor positions that are not distinct whole numbers must be acknowledged", () => {
  const c = makeCase();
  biz(c, "c-1").selection = { position: 2, reason: "Result 2" };
  biz(c, "c-2").selection = { position: 2, reason: "Result 2" };
  assert.equal(find(runChecks(c, ASOF), "selection.positions")?.severity, "warn");
});

// ---------------------------------------------------------------- 16. the draft mark
test("a draft is marked across every page and in the document title; a final carries no mark", { timeout: 180_000, skip: !hasPoppler }, async () => {
  const blocked = sampleCase();
  blocked.businesses[1].identity.confirmed = false;
  const draft = buildReport(blocked, ASOF);
  assert.equal(draft.draft, true);
  const draftFile = path.join(TMP, "rt-draft.pdf");
  writeFileSync(draftFile, await renderBenchmarkPdf(draft));
  // Read in drawing order: the rotated mark comes out letter by letter, so spaces are removed before counting.
  const pages = spawnSync("pdftotext", ["-raw", draftFile, "-"], { encoding: "utf8" }).stdout.split("\f").filter((p) => p.trim());
  assert.equal(pages.length, 5);
  for (const [i, p] of pages.entries()) {
    const marks = p.replace(/\s+/g, "").match(/DRAFT/g) ?? [];
    assert.ok(marks.length >= 2, `page ${i + 1} needs the mark across the page as well as the footer line, found ${marks.length}`);
  }
  assert.match(spawnSync("pdfinfo", [draftFile], { encoding: "utf8" }).stdout, /Title:\s+DRAFT, not for release/);

  const finalFile = path.join(TMP, "rt-final.pdf");
  writeFileSync(finalFile, await renderBenchmarkPdf(buildReport(sampleCase(), ASOF)));
  assert.doesNotMatch(pdfText(finalFile), /DRAFT/);
  assert.doesNotMatch(spawnSync("pdfinfo", [finalFile], { encoding: "utf8" }).stdout, /DRAFT/);
});

// ---------------------------------------------------------------- 17. links
test("only https links are written into the report", async () => {
  for (const url of ["javascript:app.alert(1)", "file:///etc/passwd", "data:text/html,x"]) {
    const c = sampleCase();
    c.businesses[0].listingUrl = url;
    assert.ok(blocks(c).includes("s-sample.url.scheme"), url);
    const rep = buildReport(c, ASOF);
    assert.equal(rep.matrix[0].url, "");
    const bytes = (await renderBenchmarkPdf({ ...rep, draft: true })).toString("latin1");
    assert.equal(bytes.includes("/URI (javascript:") || bytes.includes("/URI (file:") || bytes.includes("/URI (data:"), false, url);
  }
});

// ---------------------------------------------------------------- 18. shape check
test("the shape check refuses dates that are not dates and counts that are not whole", () => {
  const badDate = sampleCase();
  badDate.updatedAt = "not a date";
  assert.equal(parseBenchmarkCase(badDate).ok, false);
  const badRead = sampleCase() as unknown as { businesses: { themes: { reviewsRead: unknown } }[] };
  badRead.businesses[0].themes.reviewsRead = "900";
  assert.equal(parseBenchmarkCase(badRead).ok, false);
  assert.equal(parseBenchmarkCase(sampleCase()).ok, true);
  for (const f of ["variant-strong", "variant-partial", "variant-minimum", "variant-maximum"]) {
    assert.equal(parseBenchmarkCase(JSON.parse(readFileSync(path.join(ROOT, `sprint/tests/fixtures/${f}.json`), "utf8"))).ok, true, f);
  }
});

// ---------------------------------------------------------------- 23. and 25. limits and cross-checks
test("review ages must agree with each other and with the count", () => {
  const order = makeCase({ subject: { newest: "y2", tenth: "w1" } });
  assert.ok(blocks(order).includes("s-1.age.order"));
  const few = makeCase({ subject: { count: 4, tenth: "m3", low: 0, replies: 2, lowUn: 0 } });
  assert.ok(blocks(few).includes("s-1.age.tenth"));
  const absurd = makeCase();
  (biz(absurd, "c-1").google.reviewCount as Metric<number>) = observed(PROTOCOL.maxReviewCount + 1, BY, biz(absurd, "c-1").listingUrl, AT);
  assert.ok(blocks(absurd).includes("c-1.count.range"));
});

// ---------------------------------------------------------------- the PDF route
test("route: a ready case gives a final PDF; a blocked case is refused unless a draft is asked for", { timeout: 180_000 }, async () => {
  const ok = await post({ case: freshSample() });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("x-report-draft"), "0");
  assert.equal(Buffer.from(await ok.arrayBuffer()).subarray(0, 4).toString("latin1"), "%PDF");

  const blocked = freshSample();
  blocked.businesses[0].themes = { reviewsRead: 500, praise: ["Rated 4.9 by 2,000 happy customers"], complaints: [], evidence: null };
  const refused = await post({ case: blocked });
  assert.equal(refused.status, 422);
  // As a draft it can be downloaded, but the unevidenced themes are left out of it altogether.
  const draft = await post({ case: blocked, draft: true });
  assert.equal(draft.status, 200);
  assert.equal(draft.headers.get("x-report-draft"), "1");
  assert.equal(Buffer.from(await draft.arrayBuffer()).toString("latin1").includes("2,000"), false);

  const unconfirmed = freshSample();
  unconfirmed.businesses[1].identity.confirmed = false;
  assert.equal((await post({ case: unconfirmed })).status, 422);
  const asDraft = await post({ case: unconfirmed, draft: true });
  assert.equal(asDraft.status, 200);
  assert.equal(asDraft.headers.get("x-report-draft"), "1");
});

test("route: wrong content type, bad JSON, a bad shape and a tampered case are each refused with a plain message", async () => {
  assert.equal((await post({ case: freshSample() }, { "content-type": "text/plain; x=application/json" })).status, 415);
  assert.equal((await post("{ not json")).status, 400);
  assert.equal((await post({ case: { schema: 1 } })).status, 400);
  assert.equal((await post({ case: freshSample(), draft: "false" })).status, 400);
  const tampered = freshSample() as unknown as { businesses: { google: Record<string, unknown> }[] };
  tampered.businesses[0].google.extra = null;
  const res = await post({ case: tampered });
  assert.equal(res.status, 400);
  assert.doesNotMatch(await res.text(), /at .*\.ts|node_modules/);
});

// ---------------------------------------------------------------- 20. intake
test("intake: a filled hidden field is never answered with a confirmation", async () => {
  const { requestBenchmark } = await import("../../src/app/audit/actions");
  const form = new FormData();
  for (const [k, v] of Object.entries({ business: "Acme", suburb: "Ryde", trade: "Plumbing", contact: "a@b.co", website_url: "x" })) form.append(k, v);
  const res = await requestBenchmark({ status: "idle" }, form);
  assert.equal(res.status, "error");
});

test("intake: with no destination set a valid request is a demonstration, and line breaks cannot add lines", async () => {
  const { requestBenchmark } = await import("../../src/app/audit/actions");
  const before = process.env.AUDIT_WEBHOOK_URL;
  delete process.env.AUDIT_WEBHOOK_URL;
  try {
    const form = new FormData();
    for (const [k, v] of Object.entries({ business: "Acme\nTrade: Spoofed", suburb: "Ryde", trade: "Plumbing", contact: "0412 345 678" })) form.append(k, v);
    const res = await requestBenchmark({ status: "idle" }, form);
    assert.equal(res.status, "demo");
    assert.equal(res.values?.business, "Acme Trade: Spoofed");
    const junk = new FormData();
    for (const [k, v] of Object.entries({ business: "Acme", suburb: "Ryde", trade: "Plumbing", contact: "++++((((00000000----" })) junk.append(k, v);
    assert.equal((await requestBenchmark({ status: "idle" }, junk)).status, "error");
  } finally {
    if (before !== undefined) process.env.AUDIT_WEBHOOK_URL = before;
  }
});

// ---------------------------------------------------------------- 21. the workspace gate
test("gate: the cookie is a keyed digest that the old short token and a wrong passcode do not match", async () => {
  const { expectedToken, tokenMatches } = await import("../../src/proxy");
  const token = expectedToken("correct horse");
  assert.match(token, /^v2\.[0-9a-f]{64}$/);
  assert.equal(tokenMatches(token, "correct horse"), true);
  assert.equal(tokenMatches(token, "correct horsf"), false);
  assert.equal(tokenMatches("v1.a2f171bc.13", "correct horse"), false);
  assert.equal(tokenMatches(expectedToken("aaaaaaaxnmtqp"), "correct horse"), false, "the collision found against the old token no longer works");
  assert.equal(tokenMatches(undefined, "correct horse"), false);
  assert.equal(tokenMatches("", "correct horse"), false);
});

