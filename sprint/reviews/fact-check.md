# Fact check, 8 December 2026

Legend: P = problem, C = positively confirmed. Line numbers are from the current working tree.

| # | Document and line | Claim | Verdict | Evidence | Fix |
|---|---|---|---|---|---|
| 1 P | 01-commercial-model.md:69 | Model A "pays less than a virtual assistant's rate in the base case" | wrong | Model A base is A$44/h. 03 §7 gives VA at about A$35 (Bark A$32). A$44 is above it, below only the A$50 blend | Say "below the A$50 blended rate and the A$85 consultant rate" |
| 2 P | model:77 | "10% to 20% roughly triples the hourly return" | wrong | Rerunning the script's formulas: C goes A$75 to A$91 (+22%); B goes A$24 to A$41 (1.7x) | "lifts Model C by about a fifth and Model B by about 70%" |
| 3 P | model:70 | B worse than A "unless one in three Benchmarks converts" | wrong | Base-case break-even is about 23% (one in four or five); at 33% B is A$58 vs A A$44 | "unless about one in four converts" |
| 4 P | model:79 | 80 to 50 minutes "lifts Model A by about a quarter" | overstated | A$44.4 to A$53.2 = +20% | "about a fifth" |
| 5 P | model:25 vs research 02 §E:61 | Verify 20-25 min (allow 30-45) | inconsistent | The sprint's own research estimates 10-15 min per listing, 1-1.5 h for client plus 4 competitors, and 15-25 min per listing for early runs. The 20-25 figure is the tool's per-item guess. Total 1.33 h base then looks low | Use 60-90 min verify as base, or state that 20-25 is untimed and contradicts research 02 |
| 6 P | model:28 | Watch 0.67 h/month, 66% margin | inconsistent | Promise includes monthly re-check (about 0.4 h by the model's own verify time) plus a quarterly Benchmark (1.33 h / 3 = 0.44 h) plus reply drafts. That is at least 0.84 h before drafting. The 0.67 base is below it | Rebuild the Watch hours from components, rerun script |
| 7 P | model:32 | A$50/h labelled **B** | overstated | 03 §7 recommends A$85 (strategy, sales) and A$35 (admin). A$50 is the author's blend, so it is **A** | Relabel A |
| 8 P | model:47, script:24 | Base cold-call accept 4.0% labelled **B** | overstated | 03 gives 4.82% and 2.7% for call-to-meeting, not call-to-paid-Benchmark. 4.0% appears nowhere. Meeting rate is also a weaker proxy than "accepted Benchmark" | Label base A; state the proxy |
| 9 P | model:17 | Watch replaces Essential "at a third of the labour" | unsupported | No labour figure for Essential anywhere. A$99 is a third of A$299 in price only | "at a third of the price" |
| 10 P | model:7 | "Every vendor that sells them scrapes"; "no licensed feed" | overstated | Research 01 §6 and 02 §C:48: none found, "an inference from absence, not a confirmed fact" | "We found no licensed feed, and the vendors we found scrape" |
| 11 P | model:7 | What can be sold "legitimately": a person's dated reading | overstated | Research 01 §2: manual transcription is "genuinely ambiguous", Additional Terms not read in full, "not an express permission", low-medium confidence | "lowest-risk route we found, not cleared by Google" |
| 12 P | model:83 vs Hero.tsx:35, Pricing.tsx:13 | Founding offer | inconsistent | Model and sales scripts require 20 min of feedback in return and payment after the walk-through. Site says only "pay after you've read it, only if it was useful" | Disclose the feedback request on the site, or drop it from the scripts |
| 13 P | PDF p3, analyse.ts:119 and :128 "why" text | "Recent reviews are the ones a prospective customer reads first"; "that is where a reader starts" | unsupported | Research 03 §4 safe wording is "customers read reviews, recent ones count". The recency stat is a US vendor survey. Research 01 says Google's default order is relevance, not newest | Soften to "Recent reviews are easy for a customer to see" or cut the "where a reader starts" clause |
| 14 P | PDF p4 rec 3 | "incentives and selective asking breach Google's rules and consumer law" | overstated | Google: confirmed. Selective solicitation and incentives are prohibited (support.google.com/contributionpolicy/answer/7400114). ACCC: incentives for positive reviews "risk" breaching ACL, and disclosed incentives offered for any review can be lawful (accc.gov.au/business/advertising-and-promotions/online-reviews-for-product-and-services). Neither is in the sprint research | "breach Google's rules and can mislead customers under consumer law" |
| 15 P | Request form demo (RequestForm.tsx:69, :125) | "Nothing is sent or stored"; "Your details stayed on this page" | overstated | actions.ts:216-220 makes no write and no log when AUDIT_WEBHOOK_URL is unset (**stored: confirmed false is correct**), but the form is a server action: the details are POSTed to the server and returned. Failure path logs only the status text | "Nothing is saved or forwarded"; drop "stayed on this page" |
| 16 P | Sample.tsx:9, p5 | "Each number with its source and the date" | overstated | Evidence table gives one date per business row and one source footnote. The "Also recorded" block (ProductReview 3.6 / 7, website, hours) has no date or source on the page, while p5 says unlisted platforms "were not checked" | Add source and date to that block |
| 17 P | PDF p2, p5 | Median reviews printed "155"; method says midpoint "rounded to one decimal" | inconsistent | Median of 28, 97, 212, 318 is 154.5 | Print 154.5 or reword the method |
| 18 P | Hero/Pricing/Faq "five-page report" with "three to five competitors" | five pages | wrong for 5 competitors | I built the sample with a 5th competitor: 6 pages. BenchmarkReport.tsx:7 says "five pages or so". The max-5 rule is a warning only | "five to six pages", or enforce layout |
| 19 P | public sample PDF | Built from current source | inconsistent | Rebuilt PDF differs in text (curly vs straight apostrophes) | Rerun build-sample.sh |
| 20 P | acquisition-tests.md:55-62 | Worksheet command shows 6 min per case | inconsistent | Raw log says 6. Current tool prints "about 21 minutes" for P01 (outstandingMinutes now includes competitors). Doc's 17 min is a hand calculation | Update table or note the tool changed |
| 21 P | acquisition-tests.md:30 | Competitor selection "not attempted by design" | inconsistent | Raw log shows five competitor-candidate WebSearches; private notes list candidates | "searched only, not selected" |
| 22 P | Footer.tsx:14, layout title, site.ts:20 vs sales | "across Australia" | unsupported | Sales and model say one-person Sydney service; CLAUDE.md says Sydney trades | Founder to confirm area |
| 23 P | Hero.tsx:19 | "Customers compare a short list before they call" | unsupported | 03 §4 has only True Local (56% search online first; two-thirds find choosing hard) | Cite or soften |
| 24 P | Hero/Pricing A$190 | List price | unsupported | Never charged; 03 found no Australian standalone audit price | Founder decision, not a fact |

## Confirmed
- C: PDF 4.3, 41, 3-5 months, ranks 4th of 5 (rating and reviews), median rating 4.7, gap 0.4, last-10 split 2/1/1/6, replies 2/9/6/10/0, ages, 7 Dec dates, 4 competitors: all match JSON and recompute. Bar and dot charts are plotted to scale (4.3 and 4.7 positions, bar lengths proportional to 318).
- C: "Illustrative sample. The businesses and every figure in it are fictional." is on all 5 pages. Hero alt text matches p1.
- C: Prices 190 / 95 / 99 / 499, five places, 15-minute walk-through, "three to five" (protocol min 3, max 5) agree across site, model, script, sales. Script outputs reproduce every model table (16% conversion, 26 customers, A$5,774).
- C: Benchmark pipeline has no fetch or AI call; refuses to issue without operator name, evidence, dated figures (14-day freshness), identity confirmation and 3 competitors; unverified optional figures print "n/a". "A person checks every figure" means a person records them. The code stores the operator's name but cannot prove the check. "Made by the same system": true of the engine. No real Google figure has yet been read.
- C: Minutes are recorded per case (ReportStep.tsx). No card code exists. No em or en dashes and no American spellings in customer copy or the PDF.
- C (law): ACMA says business numbers cannot go on the Do Not Call Register unless the phone is mostly private use, so the sales check "especially mobiles" is cautious, not wrong. Telemarketing hours Mon-Fri 9-8, Sat 9-5, none Sunday (acma.gov.au/do-not-call-register). Spam Act: publication of an address is not consent by itself but has a conspicuous-publication exception. The sales wording "not automatic consent" is accurate. The sales file avoids specifics, which is right.

## Safe to publish as is
Hero, HowItWorks, Faq (all four answers), Footer disclaimer, audit page metadata, site.ts figures, sample PDF numbers.

## Must change before publishing
Items 13, 14, 15, 16, 17, 18, 12. Model items 1-11 before the model drives a go/no-go.

## Needs the founder
hello@reputrail.com.au exists and is monitored; "within one working day" and "two working days" are operating commitments (not facts), as are "only pay if useful" and "no lock-in"; GST status and ABN (footer blank, template note unresolved); service area; whether the Google review-flagging help in objection 3 is in scope; privacy page claims (two-factor, encrypted documents) not checked.
