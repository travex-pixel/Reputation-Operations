import test from "node:test";
import assert from "node:assert/strict";
import { readiness } from "../../src/lib/benchmark/checks";
import { analyse } from "../../src/lib/benchmark/analyse";
import { buildReport, verifyReport } from "../../src/lib/benchmark/report";
import { ASOF, sampleCase } from "./helpers";

test("sample case is ready to issue as of 2026-12-08", () => {
  const r = readiness(sampleCase(), ASOF);
  assert.equal(r.canIssue, true);
  assert.equal(r.blocks.length, 0);
  assert.equal(r.openWarnings.length, 0);
});

test("sample case: only an info flag (platform conflict) is raised", () => {
  const r = readiness(sampleCase(), ASOF);
  assert.deepEqual(r.flags.map((f) => [f.id, f.severity]), [["s-sample.other.0.conflict", "info"]]);
});

test("sample case: verifyReport finds no stray figures", () => {
  assert.deepEqual(verifyReport(buildReport(sampleCase(), ASOF)), []);
});

test("sample case: report has 3 opportunities and at most 5 recommendations", () => {
  const rep = buildReport(sampleCase(), ASOF);
  assert.equal(rep.opportunities.length, 3);
  assert.ok(rep.recommendations.length >= 1 && rep.recommendations.length <= 5);
  assert.equal(rep.draft, false);
  assert.equal(rep.illustrative, true);
});

test("sample case: analysis figures", () => {
  const a = analyse(sampleCase(), ASOF);
  assert.equal(a.comparators, 4);
  assert.equal(a.groupSize, 5);
  assert.equal(a.ratingMedian, 4.7);
  assert.equal(a.countMedian, 154.5);
  assert.equal(a.repliesMedian, 7.5);
  assert.equal(a.ratingRank, 4);
  assert.equal(a.countRank, 4);
  assert.equal(a.ratingGap, -0.4);
  assert.deepEqual(a.opportunities.slice(0, 3).map((o) => o.id), ["unanswered_low", "low_share", "rating_gap"]);
});

test("sample case: same inputs and date give the same report", () => {
  assert.deepEqual(buildReport(sampleCase(), ASOF), buildReport(sampleCase(), ASOF));
});

test("sample case goes stale 15 days later and can no longer be issued", () => {
  const later = "2026-12-23T10:00:00+11:00";
  const r = readiness(sampleCase(), later);
  assert.equal(r.canIssue, false);
  assert.ok(r.blocks.some((f) => f.id === "subject.core"));
  assert.ok(r.blocks.some((f) => f.id === "competitors.min"));
  assert.equal(buildReport(sampleCase(), later).draft, true);
});
