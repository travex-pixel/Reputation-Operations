# Commercial feasibility and delivery sprint

8 December 2026. Branch `sprint/feasibility-delivery`. Nothing here is deployed to production, nothing was spent, and no business was contacted.

## Verdict: PIVOT, with STOP as the default

- **Not GO.** Nothing has been sold or timed. Every commercial figure is an assumption.
- **PIVOT** from the managed-service pitch to one product: the Reputation Benchmark, a five-page report made by a person from public listings.
- **STOP is what happens unless a small paid test passes.** The test and its kill rules are below. Five customers cannot prove the model. They can only fail to kill it.
- At 35 founder hours a month the model tops out at about 10 recurring customers and about A$2,000 a month. That is a side income, not a company. Decide whether that is worth your time before you start.

The reasoning is in `sprint/commercial/01-commercial-model.md` (revision 2). The numbers come from `node sprint/commercial/unit-economics.mjs`.

## What the sprint found

### 1. The data cannot be collected automatically, legitimately

| Question | Answer | Where |
|---|---|---|
| Can the Google Places API supply report figures? | No. The Maps Platform Terms (§3.2.3) forbid storing the content or making derived content from it. Only a place ID may be kept | `sprint/research/01-google-sources.md` |
| Can a scraping vendor supply them? | No. They scrape Google. No licensed review feed was found | `sprint/research/01-google-sources.md` |
| Can an AI model supply a rating? | Never. That is inference, not observation. The engine has no path for it | `src/lib/benchmark/` |
| What does work? | A person opens each public listing and types in a handful of figures, with the link, date and their name | `sprint/DATA-ACQUISITION.md` |
| Is that legally settled? | No. It is the lowest-risk route found, reasoned from the terms, not cleared by Google or a lawyer | `sprint/research/02-other-sources-and-law.md` |

Field test on five real Sydney businesses from this sandbox (no person at a browser): **0 of 5** obtained automatically for every item the report needs. The pipeline refused to issue all five and listed what a person must check. No figure was estimated or carried over. Record: `sprint/evidence/acquisition-tests.md`. The private case files are in `data/benchmark/cases/` (gitignored).

**So no real-business report exists yet.** Producing one needs a person with a browser. That is the first thing to do (see "Next" below).

Manual work per report, estimated and not yet timed: about 21 minutes of listing checks by the tool's own count, and about 2 hours in all once the note, hand-over and walk-through are counted.

### 2. What was built

| Part | What it does | Where |
|---|---|---|
| Benchmark engine | Stores each figure with value, source, link, date and observer. Derives verified / indicative / out of date / not available. Analysis reads verified figures only. Refuses to issue a report with a blocking problem | `src/lib/benchmark/` |
| Report | Five A4 pages: the answer, the comparison, what stands out, what to do in order, method and sources. Every page numbered. Holds at five pages for three, four and five competitors | `src/lib/benchmark/pdf/BenchmarkReport.tsx` |
| Sample | A fictional plumber against four fictional competitors, made by the same system and marked as fictional on every page | `public/sample/`, `bash scripts/build-sample.sh` |
| Command line | `npx tsx scripts/benchmark.tsx check|worksheet|pdf <case.json> [out.pdf]` | `scripts/benchmark.tsx` |
| Operator screen | Phone-first steps in the workspace: request, identify, competitors, figures, check, report. Cases live in the browser and export as a file. The PDF is re-checked on the server before it is made | `/workspace/benchmarks` |
| Website | One page: headline, sample, how it works, price, four questions, request form. 461 words, 6.8 phone screens (was about 1,330 words, 16.4 screens) | `src/app/page.tsx` |
| Intake | Four fields. With no delivery destination set it is labelled a demonstration, runs entirely in the browser, posts nothing, and hands the details to the visitor's own email app | `src/components/RequestForm.tsx` |
| Commercial model | Prices, unit economics, capacity, staged test, risks | `sprint/commercial/` |
| Sales package | Outreach drafts, discovery questions, objections, one-page proposal | `sprint/sales/` |

### 3. Rules the system enforces

- A rating or count is only ever typed in by a person. There is no default, estimate, model call or API fetch that supplies one.
- Blank means not observed. A missing figure prints as "n/a", never as zero.
- Evidence older than 14 days is out of date and is not used. Evidence dated in the future is not used.
- Every number printed in the report's prose must match a verified figure, or the report is refused (`verifyReport`).
- A report with a blocking problem can only be made as a draft. A draft says DRAFT across every page and in its title.
- The operator's note and the theme lines may not contain any figure. Figures live in the table, where each one has a source.
- Evidence must be complete: source, observer, date and an https link. A Google figure must come from the public Google listing.
- Five competitors is the maximum. A sixth blocks the report.
- A case file with an unknown field, a bad date or a repeated business is refused before anything is calculated.
- Real-business case files are gitignored. The repository is public.

## Test results

| Check | Result | Record |
|---|---|---|
| Engine and report tests (`npm run test:benchmark`) | 171 of 171 pass | `sprint/tests/engine-test-results.md` |
| Rendered PDFs: sample, strong, partial, three and five competitors | 5 pages each, every page numbered, no en or em dashes | `sprint/tests/rendered/` |
| Workspace operator flow (Playwright, 390 and 1280) | 94 of 94 pass | `sprint/tests/workspace-benchmarks-results.md` |
| Request form (Playwright, 390) | 11 of 11 pass, including "posts nothing to the server" | `.impeccable/review/site-form-check.js` |
| Workspace passcode gate (production build, test passcode) | 10 of 10 pass | `.impeccable/review/gate-check.js` |
| Field test, five real businesses | 0 of 5 automated, 5 of 5 correctly refused | `sprint/evidence/acquisition-tests.md` |
| Type check, lint, production build | All pass | `npx tsc --noEmit && npm run lint && npm run build` |

The first engine test run found 10 defects (for example: future-dated evidence counted as verified, a text rating passing as a number, an invented ordinal slipping past the checker). All were fixed and now have tests. The technical red-team then found 31 more problems. 31 new tests cover the fixes.

## Independent reviews and what changed

| Review | Main findings | What was done |
|---|---|---|
| Commercial red-team (`sprint/reviews/commercial-red-team.md`) | Revision 1 overstated the return, undercounted selling and delivery time, and set a test that could pass by luck | Numbers model rewritten (revision 2). Document rewritten. Watch redesigned to about one hour a month. Prepaid test with kill rules adopted |
| Fact check (`sprint/reviews/fact-check.md`) | Several claims wrong, overstated or unsupported across the model, site and sales copy | Each corrected or cut. The "customers compare a short list" line is gone. The form no longer claims details "stayed on this page" while posting them |
| Design review (`sprint/reviews/design-review.md`) | No page numbers, findings said three times, review strip failed in greyscale, figures not traceable, sample illegible on a phone | Report relaid: findings once, steps once with their reasons, an accessible review strip on page one, a numbered source list with links and times. Phone visitors get a legible crop of page one |
| Technical red-team (`sprint/reviews/technical-red-team.md`) | 31 findings. The worst: unsourced numbers could reach a final report through the note and the theme lines, a draft could pass for a final, and the workspace cookie could be forged | 24 fixed and tested, 6 partly fixed, 1 left for you. Open items are listed below |

## Technical red-team: what was fixed and what was not

An independent reviewer attacked the engine, the PDF route, the workspace gate and the intake. The full list of 31 findings, with the command that reproduces each, is in `sprint/reviews/technical-red-team.md`. Its last section records what happened to each one.

**Fixed, each with a test:**

- **Unsourced numbers in a final report.** The note and the theme lines could carry a figure nobody verified ("rated 4.9", "twice as many"). Any numeral there now blocks the report. The theme lines also need their own evidence and a count of reviews read.
- **Incomplete evidence counted as verified.** A figure with a blank source or a non-https link passed. Evidence must now be complete, and a Google figure must cite the public Google listing.
- **The printed median and the rule disagreed.** The prose rounded the competitor median while the rule used the exact one. Both now use the same printed value, and the gap rule works in whole twentieths so 0.1 + 0.2 cannot tip it.
- **A draft could pass for a final.** The draft mark was one small line. It is now across every page and in the document title.
- **The workspace cookie could be forged** by anyone who knew its format. It is now a keyed digest of the passcode. Each wrong guess costs 600 ms. You will be asked for the passcode once more after this ships.
- **AI and Places actions ran without the passcode.** They now check the cookie themselves.
- **Malformed case files** (unknown fields, bad dates, repeated ids, absurd counts) are refused with a plain message. The command line no longer prints a stack trace or exits 0 on an unknown command.
- **Intake.** The hidden spam field no longer returns a success message, line breaks are stripped, phone numbers are checked properly, and the delivery call cannot be redirected.

**Not fixed. Know these before you rely on it:**

1. **Real ratings are already in the public repository.** `research/prospect-list-v2.csv` and `src/lib/data/prospects.seed.json` hold real businesses' ratings from before the sprint, and the seed ships in the workspace bundle. The sprint did not add any. Removing them breaks the prospect list, so it is your call. It is one more reason to make the repository private.
2. **No rate limit.** The intake and the passcode screen have a delay but no per-visitor limit. That needs a store, and there is no database. Use a long passcode. Add Vercel's firewall rate limit when the form goes live.
3. **The workspace is open when `WORKSPACE_PASSCODE` is not set.** That is deliberate for local work. Set it on every deployment.
4. **Words are not policed.** "Twice as many" in a note raises a warning, not a block. Business names, suburb, trade and the search wording print as typed. Read the PDF before you send it.
5. **Smaller items.** Report fonts load from the working directory, so run the command line from the repository root. A stored case that fails the stricter checks drops out of the list without a message. Export cases you care about.

## Operating requirements (the honest version)

- **It is a hybrid, and the manual half is the product.** A person spends about 2 hours per report. Nothing about data collection is automated and the site does not say it is.
- **Evidence expires in 14 days.** Check the listings and issue the report in the same week.
- **The website sample goes out of date** for the engine after 21 December 2026 because its evidence dates are fixed. `scripts/build-sample.sh` pins the date so it still builds. The PDF itself says when it was prepared.
- **Not yet set up, all yours to decide:** a real mailbox (`NEXT_PUBLIC_CONTACT_EMAIL`), a delivery destination for the form (`AUDIT_WEBHOOK_URL`), `WORKSPACE_PASSCODE` on the deployment, ABN and GST position, a payment method (bank transfer or PayID is assumed).
- **Before charging anyone:** have a lawyer look at the method, the report disclaimer and the consumer-law wording.
- **Service area:** the site says "across Australia, based in Sydney", as you asked earlier. The sales material assumes Sydney. Pick one.

## How to fulfil the next request

On a phone or a laptop, signed in to the workspace:

1. Open **Benchmarks**, tap **New benchmark**, and enter the business name, suburb, trade and how the request arrived.
2. **Identify.** Open the Google listing from the link on screen. Confirm it is the right business and paste its address bar link.
3. **Competitors.** Run the search shown (trade plus area). Add the first three to five trading businesses in the same trade, skipping advertisements and directories. Record the position of each.
4. **Figures.** For each business type what the listing shows: rating, number of reviews, age of the newest review, replies in the last 10. For the customer only: age of the 10th newest review, low reviews in the last 10, and low reviews without a reply. Each entry stamps your name, the link and the time. If you cannot see a figure, mark it not available and say why. Never guess.
5. Read the 10 most recent reviews and note up to two things people praise and two they complain about, in your own words. Do not quote or name a reviewer.
6. **Check.** Fix every blocking flag. Acknowledge warnings only if you have looked.
7. **Report.** Enter the minutes you spent. Download the PDF. Read it once, start to finish.
8. Send it. Mark the case as issued. Export the case file and keep it somewhere private (never in this repository).
9. After the walk-through, ask: "Which figure in this surprised you?" Write down the answer.

The same steps from a laptop terminal: `npx tsx scripts/benchmark.tsx worksheet <case.json>` prints what is outstanding, `check` lists the flags, `pdf` makes the report.

## Next: the test that decides it

| Stage | Do | Stop if |
|---|---|---|
| 0. Before selling | Deliver the one free report already owed, plus two dry runs, through the workspace. Time each | The median is over 2.5 hours |
| 1. Paid | About 100 calls or warm contacts offering the founding Benchmark: A$95 up front, refunded in full if not useful, for 20 minutes of feedback | Fewer than 3 prepaid orders, or 3 of the first 5 owners say nothing surprised them |
| 2. Recurring | Offer Watch (A$99 a month) to those customers | Nobody pays for a second month without being chased |

Sales material for stage 1 is in `sprint/sales/`.

## Decisions waiting on you

1. Confirm or change the prices and the founding offer (A$190, A$95 prepaid with refund, Watch A$99, Managed A$499).
2. Run stage 0, or stop here.
3. Merge or discard this branch. It is pushed to GitHub as `sprint/feasibility-delivery` so the work is not lost. It is not merged and production is untouched. Vercel may build a preview of it.
4. Lawyer review before stage 1.
5. Mailbox, form destination, ABN and GST.
6. Still open from before the sprint: make the repository private (the handover document is held back until then, and see the real ratings noted above), and the Next.js security upgrade from 16.4.4 to 16.5.0.
