# Commercial model and unit economics (revision 2)

8 December 2026. Replaces revision 1, which two independent reviews found wrong in several places (`sprint/reviews/commercial-red-team.md`, `sprint/reviews/fact-check.md`).

## Summary

- **Verdict: PIVOT, with STOP as the default outcome.** Not GO. The pivot is from a managed-service pitch to the Reputation Benchmark as the lead product. It only stands if the staged test in section 8 passes.
- Nothing has been sold and nothing has been timed. There is no customer data. Every input below is an assumption or a borrowed outside figure.
- A one-off report alone is not viable. In the base case it returns A$25 per founder hour at A$190 and A$19 at A$95.
- The hybrid (Benchmark, then Watch or Managed) is the only model that clears the A$50 an hour assumption: A$60 in the base case. With no Managed customers it is A$42. In the bear case it is A$12.
- At 35 founder hours a month, capacity is 10 recurring customers and about A$2,000 a month of recurring revenue. That is a side income, not a company.
- The test has three stages, each with a kill rule. Five customers cannot prove the model. They can only fail to kill it.
- Before you charge anyone, have a lawyer review the method, the report disclaimer and the consumer-law wording.

## How to read the numbers: every number is one of three things

1. **Printed by the script.** Run `node sprint/commercial/unit-economics.mjs` (revision 2) to reproduce it.
2. **ASSUMPTION.** An input to that script. Not a benchmark, not measured.
3. **Outside benchmark.** Cited to a section of `sprint/research/03-commercial-benchmarks.md` (written "03 §n"). That research is snippet-level: no source was read in full (03, "Read this first").

Fulfilment times are estimated, not yet timed. The decisions below are recommendations. You must confirm each one.

## 1. Products and prices

| Product | What the customer gets | What you need from them | Price |
|---|---|---|---|
| Reputation Benchmark | A short PDF report: their public Google review figures next to 3 to 5 businesses Google shows beside them, for one search on a stated date | Business name, suburb, trade | A$190 one-off |
| Watch | A monthly check of their own listing only (not competitors). Reply drafts for new reviews, which the owner approves and posts. A refreshed full Benchmark twice a year | Nothing beyond the Benchmark details | A$99 a month |
| Managed | Replies published after the owner approves each one, a review-request routine and a monthly report | The owner adds Reputrail as a manager on their Google Business Profile. Never a password | A$499 a month |

- **Founding offer, first five customers only:** A$95 paid up front, refunded in full if the owner says it was not useful. In return they give 20 minutes of feedback.
- **Owed free report:** anyone who asked while the website said the audit was free gets it free. One such request is owed. Do not name the business in any shared note.
- **A$190 has never been charged.** It is your decision, not a market fact. 03 §1 found no Australian price for a standalone audit of this kind. Do not present A$95 as a saving against A$190 until someone has paid A$190.
- **Managed at A$499 sits above the outside prices found.** 03 §2 lists an Australian done-for-you reply service at A$297 a month. That is one reason Managed customers may not exist.
- Prepayment is by bank transfer, because no payment system exists in the product. Nothing is promised about ratings, rankings, enquiries or revenue.

## 2. Inputs

All from the script. None is measured.

| Input | Bear | Base | Bull | Label |
|---|---|---|---|---|
| Cold calls that end in a prepaid A$95 order | 1.5% | 3% | 4.8% | ASSUMPTION. The only outside figure is a generic B2B call-to-meeting rate of 2.7% to 4.82% (03 §3). A meeting is not a prepaid order, so it is a loose proxy |
| Cold calls that end in a prepaid A$190 order | 0.7% | 1.5% | 3% | ASSUMPTION |
| Calls per hour, including list building and Do Not Call checks | 12 | 15 | 18 | ASSUMPTION |
| Hours to check the listings and write the report | 1.75 | 1.25 | 0.75 | ASSUMPTION. Estimated, not yet timed |
| Hours to hand over (walk-through, feedback, scheduling, invoice, one follow-up) | 1.0 | 0.75 | 0.5 | ASSUMPTION. Estimated, not yet timed |
| Orders refunded | 30% | 15% | 5% | ASSUMPTION |
| Benchmark customers who take a monthly service | 10% | 20% | 35% | ASSUMPTION. No credible benchmark exists (03 §3) |
| Of those, share who take Managed | 0% | 25% | 40% | ASSUMPTION |
| Months a recurring customer stays | 4 | 8.6 | 14 | ASSUMPTION. The base borrows 8.6 months from a survey of US agencies with 1 to 10 staff (03 §3). Using it for a one-person Sydney service is a guess |
| Watch hours per customer per month | 1.5 | 1.0 | 0.6 | ASSUMPTION. Estimated, not yet timed |
| Managed hours per customer per month | 4.0 | 3.5 | 3.0 | ASSUMPTION. Estimated, not yet timed |
| Value of a founder hour | A$50 | A$50 | A$50 | ASSUMPTION. A blend chosen for the script. 03 §7 recommends A$85 an hour for strategy and sales work and A$35 for admin |
| Fixed costs a month | about A$45 | about A$45 | about A$45 | ASSUMPTION. Paid hosting, a domain and one mailbox |
| Free Benchmarks accepted (model B) | twice the A$95 rate | twice | twice | ASSUMPTION |

## 3. Cost to deliver

**Data and API cost: A$0 per Benchmark** (script). No paid data source is used. **Hours to deliver one Benchmark** (verify, write, hand over): 2.8 bear, 2 base, 1.3 bull (script). Estimated, not yet timed. **Not in the script:** the lawyer review, any usage cost if reply drafts start from an AI suggestion, phone costs, and monthly invoicing and chasing. Get a quote for the lawyer before Stage 1.

**Verification effort.** A person reads each figure from the public listing and records it with source, web address, date and observer. There is no automated mode. Automated acquisition was tested and is not legitimately possible (`sprint/DATA-ACQUISITION.md`). No finished report for a real business exists yet, so the hours above are guesses until Stage 0.

**Watch hours.** The base assumes one hour a month, estimated, not yet timed. It has to cover the monthly check of one listing, the reply drafts, and two refreshed Benchmarks a year spread across twelve months. Revision 1 promised a monthly re-check of every competitor and a quarterly Benchmark in less time. That did not add up and is gone.

Gross margin before selling time, base case, at A$50 an hour (script):

| Product | Price (A$) | Hours | Labour cost (A$) | Gross margin |
|---|---|---|---|---|
| Benchmark, list | 190 | 2 | 100 | 47% |
| Benchmark, founding | 95 | 2 | 100 | -5% |
| Watch, per month | 99 | 1 | 50 | 49% |
| Managed, per month | 499 | 3.5 | 175 | 65% |

The founding Benchmark loses money at the assumed hourly value before any selling time. That is acceptable for five customers as the price of evidence. It is not a product.

## 4. Cost to win a customer

There is no cash acquisition cost in the plan. The cost is your calling hours. 03 §3 found no acquisition-cost benchmark for agencies selling to small businesses. In the base case, one recurring customer costs five Benchmarks, each with 2.2 calling hours and 2 delivery hours, before any monthly work starts. Warm contacts cost less than cold calls and should come first. They do not scale, and there is only one today.

| Per unit (script) | Bear | Base | Bull |
|---|---|---|---|
| Calling hours per accepted A$95 Benchmark | 5.6 | 2.2 | 1.2 |
| Calling hours per accepted A$190 Benchmark | 11.9 | 4.4 | 1.9 |
| Benchmarks delivered per recurring customer | 10 | 5 | 2.9 |
| Founder hours to win and serve one recurring customer (model C) | 89 | 35 | 29 |

## 5. One-off, recurring and hybrid compared

Return per founder hour (A$), counting selling, delivery and service time (script):

| Model | Bear | Base | Bull |
|---|---|---|---|
| A1. One-off at A$190 | 9 | 25 | 58 |
| A2. One-off at A$95 (founding) | 8 | 19 | 37 |
| B. Free Benchmark, then Watch only | 6 | 35 | 102 |
| C. A$95 Benchmark, then Watch or Managed | 12 | 60 | 135 |
| C0. As C, with no Managed customers | 12 | 42 | 108 |

- **One-off alone (A1, A2): not viable.** The base case returns A$25 an hour at A$190 and A$19 at A$95. Both are below the A$50 assumption and below the A$35 admin rate in 03 §7. Free audits are the market norm (03 §1), so a paid standalone report sells against free.
- **Free, then Watch (B): unproven.** The base case returns A$35 an hour. The result swings from A$6 to A$102 on a conversion rate nobody has measured. 03 §3 found no credible benchmark for free audit to paid. A free report also gives no evidence that anyone will pay.
- **Hybrid (C): the only model that clears A$50 an hour, at A$60 in the base case.** It does not reach the A$85 rate in 03 §7.
- **Hybrid without Managed (C0): A$42 in the base case.** The base case leans on a quarter of recurring customers taking Managed at A$499. Those customers may not exist. Without them the hybrid does not clear A$50.
- **Every model returns A$6 to A$12 an hour in the bear case.** The bear inputs are plausible, not extreme.
- **One limit of the script:** model C prices every Benchmark at A$95. It does not model a hybrid entered at A$190. The inputs assume half the acceptance rate at A$190 (1.5% against 3%), so do not assume the hybrid improves after the founding five.

## 6. What moves the hybrid

Model C, base case, one input changed at a time (script):

| Change one input | Return per hour (A$) |
|---|---|
| Base case | 60 |
| Conversion to recurring 10% instead of 20% | 45 |
| Conversion to recurring 35% | 75 |
| Nobody takes Managed | 42 |
| Half of recurring customers take Managed | 74 |
| Benchmark takes 3 hours to deliver | 53 |
| Benchmark takes 1.25 hours to deliver | 67 |
| Customers stay 4 months instead of 8.6 | 43 |
| Referrals: no calling time at all | 88 |

Three inputs each pull the base case below A$50 on their own: conversion, Managed share and how long customers stay. Delivery time matters less. Only one row reaches A$85: referrals with no calling time. The model works best where you have the least evidence.

## 7. Capacity

Base mix, half of the hours spent serving recurring customers (script):

| Founder hours a month | Recurring customers carried | Recurring revenue a month (A$) |
|---|---|---|
| 35 | 10 | 1990 |
| 80 | 24 | 4776 |

- **35 hours a month** is the top of the range in 03 §7. At capacity that is about A$2,000 a month of recurring revenue, before fixed costs of about A$45. It is a side income, not a company.
- **80 hours a month** is an ASSUMPTION about how much time you could give it. Even then it is one person with a ceiling and no software leverage: every report and every monthly check is a person's time.
- **You may not reach capacity.** This is reasoning from the script's figures, not a script output. In the base case one recurring customer takes five Benchmarks, each with 2.2 calling hours and 2 delivery hours. That is more than the half-month of selling time you have at 35 hours. So you would add fewer than one recurring customer a month, and customers who stay 8.6 months would leave about as fast as you replace them.

## 8. Staged test and kill criteria

Run the stages in order. Any kill rule ends the test. Do not run a second round with a changed offer.

| Stage | What you do | Stop if |
|---|---|---|
| 0. Before selling | Deliver the one owed free report and two dry runs through the workspace. Time all three. Dry runs use prospect-list businesses, are not sent, and stay out of the repo | The median is over 2.5 hours. Then stop, or redesign the report and time it again |
| 1. Prepaid founding offer | About 100 calls or warm contacts offering the A$95 prepaid Benchmark. Check numbers against the Do Not Call Register first (`sprint/sales/outreach.md`). Record calls per prepaid order, refunds and time per report | Fewer than 3 prepaid orders. Or 3 of the first 5 owners say nothing in the report surprised them |
| 2. Watch | Offer Watch at A$99 a month to those customers | No customer pays a second month without being chased |

- Count every delivered report towards the first five owners, including the free one. Three "nothing surprised me" answers stop the test whatever the total. Decide before you start whether a refunded order counts towards the three. The cautious reading is that it does not.
- The lawyer review comes before Stage 1, because Stage 1 takes money. 03's own bottom line recommends 200 to 300 contacts. About 100 is a smaller first cut. The table below shows what that costs in certainty.

Chance of passing a threshold by luck (script):

| Threshold | If the true rate is | Chance of passing |
|---|---|---|
| 1 or more of 5 take a monthly service | 10% (the bear case) | 41% |
| 1 or more of 5 take a monthly service | 20% (the base case) | 67% |
| 3 or more prepaid orders from 100 calls | 1.5% (the bear case) | 19% |
| 3 or more prepaid orders from 100 calls | 3% (the base case) | 58% |
| 3 or more prepaid orders from 100 calls | 0.5% | 1% |

Read this honestly. A bear-case business passes the Stage 1 order rule 19% of the time. A base-case business passes only 58% of the time, so the rule can stop a business that matched the base case. With five customers, a 10% conversion rate still produces one monthly customer 41% of the time. Five customers cannot prove the model. They can only fail to kill it. That is why the default is STOP and why Stage 2 asks for a second unchased payment, not a first yes.

## 9. Risks that would end it

- **Google changes the listing or its terms.** The product rests on what a public listing shows and on a person being allowed to read it. If Google hides the figures or tightens its terms, the product ends.
- **The legal position is reasoned, not settled.** A person recording a few dated public figures is the lowest-risk route this sprint found. Google has not cleared it, and its terms do not expressly license republication (`sprint/DATA-ACQUISITION.md`). The sprint found no licensed feed of Google ratings, and the vendors it found scrape. That is an inference from what was not found, not a confirmed fact. A competitor who is a sole trader could also sue for defamation (`sprint/research/02-other-sources-and-law.md` §D). A lawyer should review the method, the report disclaimer and the consumer-law wording before you charge. Watch re-reads competitors only in the twice-yearly refresh, which lowers this risk and does not remove it.
- **The report may tell owners nothing new.** 03 is silent on whether a report that says "your rating is fine" has any value to a tradie. The advice that follows is mostly known: reply, and ask every customer. The part an owner cannot easily see is the competitor comparison. The Stage 1 "surprise" rule tests this directly.
- **Someone gives the comparison away.** Free audits are the norm, and tools produce white-label reports for under US$100 a month (03, Model 1). A free tool or an agency could offer the same comparison at no charge.
- **One search is not what every customer sees.** Results vary by where the searcher is. The report and the site must say "for one search on [date]" and nothing wider.

## 10. Verdict

**PIVOT, with STOP as the default. Not GO.**

- **Why not GO:** no customer has paid, no report has been timed, the one-off does not pay, and the hybrid clears only on Managed customers and a conversion rate that nobody has observed.
- **Why not STOP today:** stopping now would rest on the same untested assumptions as continuing. The test is cheap in cash, with A$0 data cost and about A$45 a month of fixed costs, and it can return STOP quickly.

**What turns it into GO.** All of these:

1. Stage 0 median is 2.5 hours or less.
2. Stage 1 brings at least 3 prepaid orders from about 100 calls or warm contacts, and fewer than 3 of the first 5 owners say nothing surprised them.
3. Stage 2: at least one customer pays a second month of Watch without being chased.
4. A lawyer has reviewed the method, the disclaimer and the consumer-law wording and found nothing that blocks charging.
5. You rerun the script with your measured times and rates, and the hybrid still clears A$50 an hour without counting Managed customers who have not signed. Even then, GO means a solo practice with the ceiling in section 7.

**What triggers STOP.** Any one of these:

- Any kill rule in section 8.
- The lawyer says the method or the report cannot be charged for as designed, or Google changes what a public listing shows, or its terms, so that a person can no longer record the figures.
- The test is not run. Do not keep building in its place.

**What you need to confirm:** the four prices, the founding offer, the free report owed and the Watch redesign. How many hours a month you will give this, 35, 80 or another figure, then rerun the script with it. The three kill rules, before the first call. The lawyer review and its cost. GST status and ABN, and whether the prices include GST.

## 11. How the review findings were handled

Red team (`sprint/reviews/commercial-red-team.md`):

| # | Finding | Handling |
|---|---|---|
| 1 | No-risk rates applied to the A$190 price | Adopted. A$190 has its own acceptance rate (A1). The founding price is modelled separately (A2). Prepayment with a refund rate replaces pay-if-useful |
| 2 | Five-customer thresholds pass by luck | Adopted. Prepaid test, luck table in section 8, STOP as the default |
| 3 | Overstated effect of conversion | Removed. Section 6 shows the real effect, and that Managed share matters as much |
| 4 | Wrong comparisons for models A and B | Removed. Section 5 states only script figures |
| 5 | Verification time too short | Partly adopted. The base is now 2 hours, the bear 2.8, and a 3-hour case is shown. The red team's higher base is not used. Stage 0 times it and stops above a 2.5 hour median |
| 6 | Watch hours too low | Adopted. Watch is redesigned to about one hour: own listing only, refresh twice a year. The second-month payment is the Stage 2 rule |
| 7 | Selling time counts dialling only | Partly adopted. Hand-over hours are added to every Benchmark, and calls per hour include list building and Do Not Call checks. Monthly invoicing and chasing are still not counted |
| 8 | Capacity assumed 80 hours | Adopted. Section 7 shows 35 and 80, and why capacity may not be reached |
| 9 | Terms, defamation, no lawyer review | Adopted. Monthly Watch checks the customer's own listing only. Lawyer review comes before charging. Its cost is not yet in the model |
| 10 | "What they see" wording | Adopted in section 9. The site now says "what someone sees when they search for your trade in your area, on the day we look", and the report states the search and its date |
| 11 | The report may not be worth the price | Adopted as a kill rule. Cutting the report to two pages is not decided. Decide after Stage 1 feedback |
| 12 | Warm-lead metric cannot be measured | Adopted. Measure calls per prepaid order |
| 13 | A$190 is a reference price never charged | Adopted in section 1 |
| 14 | "We don't ring you to sell" | Adopted. The line has been removed from the site |

Fact check (`sprint/reviews/fact-check.md`), items about this model:

- Items 1 to 4 and 9: the wrong, overstated and unsupported claims are removed. Items 5 and 6: the verification and Watch hours are replaced by the script's inputs, labelled as not yet timed.
- Items 7 and 8: A$50 an hour is labelled an assumption. Revision 1's base call rate is gone. The base is now a 3% assumption and the proxy is stated. Items 10 and 11: the data-source and legal wording is corrected in section 9. Item 24: A$190 is stated as your decision, not a fact.
- Item 12: the offer is now prepaid with a refund, and the feedback request is stated. The site now says the same: paid up front, refunded in full if not useful, 20 minutes of feedback asked.
