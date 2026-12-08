# Workspace Benchmarks: UI check results

Run 2026-12-08T23:26:00.093Z against http://localhost:3200 with `node .impeccable/review/benchmarks-check.js`. Fictional businesses only. Viewports 390x844 and 1280x900.

**22 of 24 checks passed.**

| Viewport | Check | Result | Detail |
|---|---|---|---|
| 390 | nav: Benchmarks is first after Overview | pass | Overview, Benchmarks, Prospects |
| 390 | no horizontal overflow: list (empty) | pass | 0px |
| 390 | request: no input pre-filled with a number | pass |  |
| 390 | no horizontal overflow: request | pass | 0px |
| 390 | report: final PDF unavailable while blocking flags exist | pass |  |
| 390 | report: draft PDF downloads and is marked DRAFT | pass | Reputation-Benchmark-Fictional-Pipeworks-Test-Co-2026-12-09-DRAFT.pdf, 5 pages |
| 390 | identify: no input pre-filled with a number | pass |  |
| 390 | identify: confirm disabled before link and ticks | pass |  |
| 390 | identify: Google search link opens Maps search in a new tab | pass |  |
| 390 | identify: confirmation stamps operator and time | pass |  |
| 390 | no horizontal overflow: identify | pass | 0px |
| 390 | competitors: suggested search uses trade and area | pass |  |
| 390 | competitors: new competitor has no number pre-filled | pass |  |
| 390 | competitors: four added, confirmed and folded to summaries | pass | 4 |
| 390 | no horizontal overflow: competitors | pass | 0px |
| 390 | figures: no input pre-filled with a number (subject) | pass |  |
| 390 | figures: untouched metrics show Not recorded | pass | 10 |
| 390 | figures: out-of-range rating rejected | pass |  |
| 390 | figures: subject figures saved with evidence and verified status | pass | rating 4.2, 10 verified chips |
| 390 | figures: recorded date and operator shown | pass | 7 |
| 390 | no horizontal overflow: figures (subject) | pass | 0px |
| 390 | figures: no input pre-filled with a number (competitor) | pass |  |
| 390 | run completed without exception | FAIL | locator.click: Target page, context or browser has been closed |
| 1280 | run completed without exception | FAIL | page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:3200/workspace/benchmarks |
