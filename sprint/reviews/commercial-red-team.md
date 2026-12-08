# Commercial red team: the PIVOT plan

8 December 2026. Independent, read-only. Recomputed with the formulas in `sprint/commercial/unit-economics.mjs`.

## Verdict

The script's arithmetic is right, but four statements in the plan don't follow from it, and the base case uses times shorter than the sprint's own research while putting a no-risk acceptance rate on a list-price sale. Corrected for fulfilment, Watch and admin time, the hybrid's base return falls from A$91 to about A$62 an hour, and a credible bear case returns A$17 to 24. At n=5 the test passes a bad business about a third of the time and fails a good one about a third of the time, so replace it before any outreach.

## Findings

| # | Sev. | Claim | Problem | Change |
|---|---|---|---|---|
| 1 | Critical | 4.0% acceptance and 70% pay rate applied to the A$190 list price (`01-commercial-model.md` l.47, 50; script l.42) | The acceptance figure is a generic call-to-meeting rate (`03` l.61), and the pay rate belongs to a *pay-if-useful* offer. Models A and C put both no-risk rates on a A$190 sale, so the optimism is counted twice. The test charges A$95, and at A$95 Model A's base is A$22/h. | Model list price with its own acceptance rate and about 100% payment. Model the founding offer separately. |
| 2 | Critical | "3 or more of 5" paid; "1 or more of 5" recurring (l.100–101) | At a true 40% pay rate, P(≥3/5) = 32%. At 10% conversion (the pessimistic case, A$30/h), P(≥1/5) = 41%. At the base 20%, the test fails 33% of the time. Paying A$95 after a 35-minute friendly call measures politeness. | Run the prepaid test below. |
| 3 | Major | "10% to 20% roughly triples the hourly return" (l.77) | Not reproducible. C base goes from A$75 to A$91 (+22%) and B from A$24 to A$41. The real lever is the Managed share: with no Managed customers, C's base is A$73 and never reaches A$85. | Correct it. |
| 4 | Major | "A … pays less than a virtual assistant's rate" (l.69); "B is worse … unless one in three converts" (l.70) | A's base is A$44, above the A$35 VA rate. B breaks even with A at about 22%, not 33%. The sensitivity row "35 → 2%" is a loop-floor artefact: A$35 is reached at 0%. | Fix the text. Start the loop at 0. |
| 5 | Major | Verification takes "about 20 to 25 minutes" (l.25) | The sprint's own estimate is 1–1.5 h for a subject plus four competitors, 2 h with ABN and licence checks (`02` l.61). The 20–25 comes from `protocol.ts` rates, which allow about 3.7 min per competitor (`acquisition-tests.md` l.66). None of it has been timed. | Use 2.25 h as base. Time three dry runs first. |
| 6 | Major | Watch at 0.67 h/month (l.28) | The quarterly Benchmark alone uses 0.44 h/month, which leaves about 14 minutes to re-read four to six listings and draft replies (§E: 50–75 minutes). Month-two cancellation reasons: no new low review, figures unchanged, and the owner's free Google app shows the same. | Price Watch for 1.5 h (about A$66/h) or drop the quarterly report. Measure month-two retention. |
| 7 | Major | Selling time counts dialling only (script l.38) | Nothing counts the walk-through and feedback (35 min), scheduling, the proposal, two follow-ups, DNCR washing, list building, or manual monthly invoicing and chasing with no direct debit. | Add about 0.75 h a Benchmark. With items 5–7, C's base is about A$62/h and A's about A$28/h. |
| 8 | Major | Capacity "about 26 … A$5,700 a month" (l.73; script l.93) | It reproduces, but assumes 80 hours a month. `03` l.122 assumes 22–35. At 35 hours it is about 11 customers, about A$2,500. Selling adds only about 2.7 recurring customers a month, so 26 is more than a year out. | Use real hours. Show the ramp. |
| 9 | Major | The method sits within Google's terms | A "growing database of other businesses' ratings moves towards the prohibited conduct" (`01` l.36), and Watch re-reads named competitors every month for every customer. Sole-trader competitors can sue for defamation (`02` l.57). The lawyer review that `02` l.58 recommends isn't budgeted. | Make Watch subject-only. Get the template reviewed before the first paid report. |
| 10 | Major | "This shows you what they see" (`Hero.tsx` l.19); "the businesses a customer sees next to you" (sample p.2) | Local results change with the searcher's location, so one operator search isn't what customers see. That's a s 18 overall-impression risk. "A run of low reviews … outweighs an older record" (p.3) is an unsourced causal claim. | Say "for one search on [date]". Cut or cite causal lines. |
| 11 | Major | The report is worth A$95–190 | `analyse.ts` reduces to seven actions: reply, fix the cause, ask everyone, reply to all, claim, complete basics, hold (l.232–244). A well-rated tradie gets "hold the position". Pages 3 and 4 repeat each other, and page 5 is method. Only page 2 (competitors' recency and replies) is hard for an owner to see. The sample shows a weak subject. | Make question 9 ("which figures surprised you") a kill metric. Cut to two pages. |
| 12 | Minor | "Over 4 [selling hours] from warm leads" (l.102) | There's one warm lead, and it's free (`outreach.md` l.101). The metric can't be measured. | Measure dials per prepaid order. |
| 13 | Minor | "A$190 one-off … First five: A$95" (`Hero.tsx` l.30–35) | A$190 has never been charged, so it's a reference price (ACCC two-price risk). | Show A$95 only until someone pays A$190. |
| 14 | Minor | "We don't ring you to sell." (`RequestForm.tsx` l.56) | The sales motion is a phone walk-through followed by a proposal. | Reword. |

## The STOP case

Even if every base assumption holds, success is a capped solo job: about A$5,700 a month for 80 hours, or about A$2,500 at the hours the research assumes. The advice is free elsewhere: reply to reviews, ask every customer. Agencies give audits away, and Google's app shows the owner their own side. The only non-obvious content is competitor comparison, and selling that monthly is the conduct Google's terms lean against, with defamation exposure to sole traders. There is no software leverage left. Every deciding input is untested, and modest corrections return A$17–24 an hour.

## Recommendation

**PIVOT, through a test whose default result is STOP.** Stopping now would rest on assumptions as untested as going on, but the current test can't reliably return STOP. Instead (about 15 hours, zero spend):

1. **3 h:** time three dry-run Benchmarks on prospect-list businesses (unsent, discarded). Stop if the median is over 2.5 h.
2. **About 10 h over two weeks:** about 100 DNCR-washed cold calls with a **prepaid** offer: A$95 paid before work, refund if not useful; or the first month of Watch at A$99, upfront, Benchmark included.
3. **Kill if** there are fewer than 3 prepaid orders from about 100 dials, no Watch prepayment, or 3 of 5 owners say nothing surprised them.
4. **Continue only if** a Watch customer renews unprompted in month two. Don't run a second round of five.
