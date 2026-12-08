# Benchmark engine test results

Date: 8 December 2026
Branch: sprint/feasibility-delivery (nothing committed)

Command:

```
npm run test:benchmark        # tsx --test tests/benchmark/*.test.ts
```

Summary output:

```
# tests 132
# suites 0
# pass 120
# fail 0
# cancelled 0
# skipped 0
# todo 12
# duration_ms ~6200
```

Files: `tests/benchmark/{sample,safety,analysis,report,cli}.test.ts` plus the non-test fixture module `tests/benchmark/helpers.ts`.
The 12 todo tests are the assertions the engine currently fails. Each is a real expectation, not weakened; they are marked `{ todo }` so the run stays green while still reporting them. Remove the `todo` option when the cause is fixed.

Typecheck: `npx tsc --noEmit` reports no errors in `tests/` (tsconfig includes `**/*.ts`). It does report 13 pre-existing errors in `src/` (missing modules in `src/app/page.tsx`, `Request.tsx`, `BenchmarkCaseScreen.tsx`), unrelated to this work.

## Defects found

| # | Test (file) | Expected | Actual | Suspected cause |
|---|---|---|---|---|
| 1 | the rating gap is consistent with the displayed (rounded) median (analysis) ; report never prints a gap or median that verifyReport rejects (analysis) | Gap printed in the report equals subject minus the displayed median; verifyReport accepts a legitimate report | With a half-median such as 4.85 the median displays 4.9 but the gap is computed from 4.85 and `Math.round` rounds negatives toward zero, so "sits 1.8 below" is printed against a 4.9 median, and verifyReport (which recomputes from the rounded median, 1.9) rejects the report as having a stray figure. Legitimate reports are refused. | src/lib/benchmark/analyse.ts:56 (`round1`) and :87 (gap from unrounded median); src/lib/benchmark/report.ts:234 (recompute) |
| 2 | future-dated evidence is not treated as verified by statusOf/analyse (safety) | Evidence dated after asOf is not "verified" and is not used by analyse | statusOf only tests `age > freshDays`, so a negative age is "verified" and analyse() uses the figure (issue is still blocked by the `.future` flag in checks.ts, but drafts and `--allow-draft` reports use it) | src/lib/benchmark/protocol.ts:37-38 |
| 3 | evidence 14 days and 1 hour old must not be verified (safety) | Stale (older than 14 days) | Verified: `daysBetween` floors, so evidence up to 14.99 days old passes | src/lib/benchmark/protocol.ts:28-30 and :38 |
| 4 | numeric string rating '4.3' is blocked (safety) | `.rating.range` block | No flag. `"4.3" * 10` coerces, so it passes the range check; statusOf treats it as verified and `buildReport` then throws `sRating.toFixed is not a function` | src/lib/benchmark/checks.ts:50 (no `typeof r === "number"` guard) |
| 5 | boolean rating is blocked (safety) | block | No flag (`true` coerces to 1) | src/lib/benchmark/checks.ts:50 |
| 6 | zero subjects: buildReport fails safely (safety); CLI pdf --allow-draft with no subject (cli) | Draft report, or a clean error | `TypeError: Cannot read properties of undefined (reading 'google')`; CLI prints a raw stack | src/lib/benchmark/analyse.ts:68 (`find(...)!`), also report.ts buildReport relies on it |
| 7 | operator note may only cite VERIFIED figures (safety) | A figure that exists only in a stale or unverified metric still raises `note.numbers` | No flag: the allow-list is built from every numeric metric value regardless of status | src/lib/benchmark/checks.ts:98-99 |
| 8 | verifyReport catches an invented ordinal such as '99th' (report) | Caught | Passes: ordinals are stripped before figures are extracted | src/lib/benchmark/report.ts:239 |
| 9 | verifyReport catches an invented figure in an acknowledged operatorNote (report) | Caught | Not scanned: `operatorNote` is not in the prose list. Only the acknowledgeable `note.numbers` warning guards it (by design arguably; flagged for a decision) | src/lib/benchmark/report.ts:237 (prose list) |
| 10 | remainingMinutes never reports 0 while required work is outstanding (report) | Greater than 0 | A lone outstanding rating (0.3 min) shows 0 minutes | src/lib/benchmark/protocol.ts:117 (`Math.round`; use `Math.ceil`) |

## Observations (no failing test)

- verifyReport's allow-list includes every integer 1..n and n-1 (report.ts:230-232) and "3"/"10", so a fabricated small count can pass.
- verifyReport's allow-list comes from the full evidence table, which includes businesses whose identity is unconfirmed, so their figures are accepted in prose (only reachable in drafts; the identity block stops issue).
- checks.ts:73 message grammar: "1 low reviews are recorded as answered".
- package.json had other uncommitted changes before this work (`@react-pdf/renderer`, `tsx`); the only line added here is `test:benchmark`.

## Second run, after fixes (8 December 2026)

All ten defects above were fixed in `src/lib/benchmark/` and `scripts/benchmark.tsx`. Three specifications were tightened rather than met as first written, and the tests were updated to the stricter rule:

| Area | First specification | Rule now enforced |
|---|---|---|
| Figure in the operator's note that is not in the verified data | Warning the operator could acknowledge | Blocks issue and cannot be acknowledged. The independent verifier also reads the note |
| Case with no subject business | Should not throw | Throws a named `BenchmarkError` with a message fit for the operator; the CLI prints one line and exits 1 |
| Minutes outstanding | Rounded to nearest | Rounded up, so outstanding work never shows as zero |

Command: `npm run test:benchmark`

```
# tests 132
# pass 132
# fail 0
# todo 0
```

## Third run, after the design and fact reviews (8 December 2026)

The report was relaid and several rules changed, so the tests were updated and extended:

| Change | Test |
|---|---|
| The competitor median for review counts is kept exact (154.5), never rounded | `half-median review count is kept exact` |
| The ten-review strip is drawn only when all three counts behind it are verified | `the ten-review strip is only built when all three counts are verified` |
| Each recommendation carries the figures it rests on, and they pass the verifier | `every recommendation reason is a figure-specific phrase` |
| Each finding points to a numbered step | `each finding on the findings page maps to a numbered step` |
| Each business in the evidence table has a link and a read time | `the evidence matrix carries a link and a read time` |
| Plain hyphens only | `report copy uses plain hyphens only` and the rendered-text check |
| The rendered PDF is exactly five pages, each numbered, for three, four and five competitors | three `rendered PDF:` tests (need poppler; skipped without it) |

One defect was found in the renderer while doing this: page numbers placed from the bottom of the page were silently dropped whenever a line height was set. They are now placed from the top, and the rendered-PDF tests read the numbers back out of the file.

One fixture was wrong: the five-competitor case copied a competitor together with its listing link, which the duplicate check correctly refused. The fixture now gives the copy its own link.

```
# tests 140
# pass 140
# fail 0
```


## Fourth run, after the technical red-team (8 December 2026)

The technical review (`sprint/reviews/technical-red-team.md`) listed ten behaviours with no test. `tests/benchmark/redteam.test.ts` now covers them, one test or more per fixed finding:

| Finding | Test area |
|---|---|
| Unsourced numbers through the note or theme lines | Any numeral in the note, the operator name or a theme line blocks issue; the independent verifier refuses it too, including unicode digits, separators and percentages |
| Themes without evidence | Theme lines are left out unless they carry complete, fresh evidence and a whole count of reviews read |
| Incomplete evidence | Blank source, observer or date, and any link that is not https, leave the figure unverified |
| Median and gap | The median printed in the prose equals the one the chart uses; the gap rule holds at the exact threshold |
| Shape check | Unknown fields, bad dates, repeated ids and absurd counts are refused by `parseBenchmarkCase` |
| Other platforms | Rating and count ranges and blank names |
| Draft mark | Read back from the rendered PDF on every page and in the title; absent from a final |
| Links | Only https links are drawn as links in the PDF |
| PDF route | Status codes for content type, malformed input, a blocked case, a draft and a ready case |
| Command line | Usage and exit codes, malformed JSON, pinned date forces a draft for a real case |
| Intake | Hidden field, demonstration state, line breaks, phone format |
| Gate | Token format and comparison |

Eight existing tests were updated to the stricter rules (for example, a sixth competitor now blocks, and theme lines need evidence).

```
# tests 171
# pass 171
# fail 0
```

The workspace gate was also run over HTTP against a production build with a test passcode (`.impeccable/review/gate-check.js`): 10 of 10. No cookie and an old-format forged cookie are both turned away from the workspace and the PDF route, a wrong passcode is refused, the right one opens the workspace, and the PDF route then returns a final PDF.
