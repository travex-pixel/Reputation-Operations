import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ASOF, ROOT, clone, sampleCase } from "./helpers";

const TMP = "/tmp/claude-0/s/975881066397/scratchpad/tests";
const run = (...args: string[]) => spawnSync("npx", ["tsx", "scripts/benchmark.tsx", ...args], { cwd: ROOT, encoding: "utf8", timeout: 170_000 });

before(() => {
  mkdirSync(TMP, { recursive: true });
});
after(() => {
  for (const f of ["blocked-case.json", "blocked-out.pdf", "sample-out.pdf", "draft-out.pdf", "nosubject-case.json", "nosubject-out.pdf"]) rmSync(path.join(TMP, f), { force: true });
});

test("CLI pdf: a case with a blocking flag exits non-zero and writes no file", { timeout: 180_000 }, () => {
  const c = sampleCase();
  c.businesses[0].google.rating = { value: null, evidence: null, unavailableReason: "not shown on listing" };
  const casePath = path.join(TMP, "blocked-case.json");
  const outPath = path.join(TMP, "blocked-out.pdf");
  writeFileSync(casePath, JSON.stringify(c));
  rmSync(outPath, { force: true });
  const r = run("pdf", casePath, outPath, "--as-of", ASOF);
  assert.notEqual(r.status, 0);
  assert.equal(existsSync(outPath), false);
  assert.match(r.stdout, /NOT READY/);
  assert.match(r.stdout, /BLOCK/);
  assert.match(r.stderr, /Refusing to issue/);
});

test("CLI pdf: a stale sample (no --as-of today is long after the evidence) is refused", { timeout: 180_000 }, () => {
  const casePath = path.join(TMP, "blocked-case.json");
  const outPath = path.join(TMP, "blocked-out.pdf");
  writeFileSync(casePath, JSON.stringify(sampleCase()));
  rmSync(outPath, { force: true });
  const r = run("pdf", casePath, outPath, "--as-of", "2027-03-01T10:00:00+11:00");
  assert.notEqual(r.status, 0);
  assert.equal(existsSync(outPath), false);
});

test("CLI pdf: the sample case with --as-of 2026-12-08T10:00:00+11:00 exits 0 and writes a PDF", { timeout: 180_000 }, () => {
  const outPath = path.join(TMP, "sample-out.pdf");
  rmSync(outPath, { force: true });
  const r = run("pdf", path.join(ROOT, "data/benchmark/sample-illustrative.json"), outPath, "--as-of", ASOF);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /READY TO ISSUE/);
  assert.match(r.stdout, /\(final\)/);
  assert.equal(existsSync(outPath), true);
  const bytes = readFileSync(outPath);
  assert.equal(bytes.subarray(0, 4).toString("latin1"), "%PDF");
  assert.ok(bytes.length > 2000);
});

test("CLI pdf --allow-draft writes a watermarked draft PDF for a blocked case", { timeout: 180_000 }, () => {
  const c = clone(sampleCase());
  c.businesses[0].identity.confirmed = false;
  const casePath = path.join(TMP, "blocked-case.json");
  const outPath = path.join(TMP, "draft-out.pdf");
  writeFileSync(casePath, JSON.stringify(c));
  rmSync(outPath, { force: true });
  const r = run("pdf", casePath, outPath, "--as-of", ASOF, "--allow-draft");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\(DRAFT\)/);
  assert.equal(readFileSync(outPath).subarray(0, 4).toString("latin1"), "%PDF");
});

test("CLI check: sample is READY TO ISSUE; blocked case lists the block with a fix", { timeout: 180_000 }, () => {
  const ok = run("check", path.join(ROOT, "data/benchmark/sample-illustrative.json"), "--as-of", ASOF);
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /0 blocking, 0 unacknowledged warnings\. READY TO ISSUE\./);
  const c = sampleCase();
  c.businesses[1].identity.confirmed = false;
  const casePath = path.join(TMP, "blocked-case.json");
  writeFileSync(casePath, JSON.stringify(c));
  const bad = run("check", casePath, "--as-of", ASOF);
  assert.match(bad.stdout, /BLOCK .*identity not confirmed/);
  assert.match(bad.stdout, /fix: /);
  assert.match(bad.stdout, /NOT READY\./);
});

test("CLI worksheet: prints outstanding items and an estimate", { timeout: 180_000 }, () => {
  const r = run("worksheet", path.join(ROOT, "data/benchmark/sample-illustrative.json"), "--as-of", ASOF);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /SUBJECT: Harcourt & Vale Plumbing/);
  assert.match(r.stdout, /Estimated manual time remaining: about 0 minutes/);
});

test("CLI: missing arguments exit 2 with usage", { timeout: 180_000 }, () => {
  const r = run();
  assert.equal(r.status, 2);
  assert.match(r.stderr, /usage/);
});

test("CLI pdf --allow-draft on a case with no subject fails cleanly (exit non-zero, no file, no stack trace)", { timeout: 180_000 }, () => {
  const c = sampleCase();
  c.businesses = c.businesses.filter((b) => b.role !== "subject");
  const casePath = path.join(TMP, "nosubject-case.json");
  const outPath = path.join(TMP, "nosubject-out.pdf");
  writeFileSync(casePath, JSON.stringify(c));
  rmSync(outPath, { force: true });
  const r = run("pdf", casePath, outPath, "--as-of", ASOF, "--allow-draft");
  assert.notEqual(r.status, 0);
  assert.equal(existsSync(outPath), false);
  assert.doesNotMatch(r.stderr, /TypeError|at .*analyse\.ts/);
});

// Rendered-document checks. They need poppler (pdfinfo, pdftotext); skipped where it is not installed.
const hasPoppler = spawnSync("pdfinfo", ["-v"]).error === undefined;

for (const [label, file] of [
  ["the sample (four competitors)", "data/benchmark/sample-illustrative.json"],
  ["the largest group (five competitors)", "sprint/tests/fixtures/variant-maximum.json"],
  ["the smallest group (three competitors)", "sprint/tests/fixtures/variant-minimum.json"],
] as const) {
  test(`rendered PDF: ${label} is exactly five pages, each numbered`, { timeout: 180_000, skip: !hasPoppler }, () => {
    const outPath = path.join(TMP, "sample-out.pdf");
    rmSync(outPath, { force: true });
    const r = run("pdf", path.join(ROOT, file), outPath, "--as-of", ASOF);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const info = spawnSync("pdfinfo", [outPath], { encoding: "utf8" }).stdout;
    assert.match(info, /Pages:\s+5\b/);
    const text = spawnSync("pdftotext", [outPath, "-"], { encoding: "utf8" }).stdout;
    for (let n = 1; n <= 5; n++) assert.ok(text.includes(`Page ${n} of 5`), `page ${n} is not numbered`);
    assert.doesNotMatch(text, /[–—]/, "no en or em dashes in the rendered text");
  });
}
