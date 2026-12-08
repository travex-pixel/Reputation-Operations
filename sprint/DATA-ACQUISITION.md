# Data acquisition: what is allowed, what works, what it costs

8 December 2026. Sources and quotations are in `sprint/research/01-google-sources.md` and `02-other-sources-and-law.md`. The field test is in `sprint/evidence/acquisition-tests.md`. Confidence is marked on each line: **read** means the primary document was read in full during this sprint, **snippet** means search-result level only and should be re-read before relying on it.

## The finding

A fully automated Reputation Benchmark cannot be built within the sources' terms. The only method that is both legitimate and reliable is a person reading each public listing and recording a handful of dated figures. The system is built around that.

## Source by source

| Source | What it could give | Can Reputrail use it for report figures? | Why | Confidence |
|---|---|---|---|---|
| Google Places API (New) | Rating, review count, up to 5 reviews by relevance | **No** | Google Maps Platform Terms §3.2.3: no pre-fetching, caching or storing of content beyond what the Service Specific Terms allow (the place ID; latitude and longitude for 30 days), and "Customer will not create content based on Google Maps Content". A PDF of ratings is stored, derived content | read |
| Google Places API, identification only | Confirming the listing and storing its place ID | Allowed, not needed | The place ID may be stored indefinitely. No key is configured and none was requested. The operator confirms identity by eye instead | read |
| Google Business Profile API | All reviews and replies for a profile | Only for a business that has authorised Reputrail as a manager | Owner-authorised access only, by application. Relevant to Managed, not to the Benchmark | snippet |
| A person reading the public Google listing | Rating, count, review ages, replies, low reviews | **Yes. This is the method** | Ordinary use of a public page by a human, a handful of figures per business, each dated and attributed. Not bulk, not automated. Google's terms do not expressly license republication, so the report records "as displayed on [date]", uses numbers only, never quotes or names a reviewer, and never characterises a competitor | read (terms); legal position is a judgement, not advice |
| Scraping vendors (DataForSEO, Outscraper, Apify, SerpApi, white-label audit tools) | Everything, cheaply | **No** | They obtain Google data by scraping. No vendor with a licensed Google review feed was found. Google sued SerpApi in December 2025 | snippet |
| An AI model asked for the rating | A plausible number | **Never** | It is inference, not observation. The engine has no path by which a model can supply a figure | by design |
| ABN Lookup web services | Legal name, ABN status, GST registration | Yes, optional | Free with a registered GUID. Not wired in; identity is confirmed on the listing | snippet |
| NSW trade licence check | Licence status | Optional, manual | Public register lookup. API terms unconfirmed | snippet |
| ProductReview, Facebook, hipages, Oneflare, Trustpilot | Rating and count on that platform | Manual reading only, optional | Same method as Google: a person reads the page and records the figure with its URL and date | snippet |
| Yelp, Foursquare | Little coverage of Australian trades | Not used | No value | snippet |

## What the field test showed

Five real Sydney businesses, from a cloud sandbox with no human at a browser (`sprint/evidence/acquisition-tests.md`):

- Obtained automatically: **0 of 5** for every item the report needs (identity, Google rating, review count, review recency, replies, competitor selection, competitor figures).
- The pipeline refused to issue all five, each with four blocking flags, and listed exactly what a person must check.
- No figure was estimated, inferred or carried over from the older research spreadsheet.

That is the system working as designed. It also means **this sprint has not produced a finished report for a real business**. That needs a person with a browser, and the workspace screen is built for it.

## The manual work, quantified

Per Benchmark, with the subject and three to four competitors:

| Step | Items | Estimated minutes |
|---|---|---|
| Find the listing and confirm identity | 1 | 1.5 |
| Subject: rating, count, newest and tenth-newest review age, low reviews, replies and unanswered low reviews in the last ten | 7 | 4.5 |
| Run the search and choose competitors by the written rule | 1 | 3 |
| Each competitor: confirm identity, rating, count, newest review age, replies in the last ten | 5 each | 3.7 each |
| **Total, three competitors** | 23 | **about 20** |
| **Total, five competitors** | 33 | **about 28** |

These are estimates written into `src/lib/benchmark/protocol.ts`. Nobody has timed them on live listings yet. The workspace has a "Minutes spent" field on every case so the first five Benchmarks replace the estimate with a measurement. Until then, plan on 30 to 45 minutes of checking.

## Rules the system enforces

1. A figure is a value plus evidence: source, web address, date and time, and the name of the person who read it. A value without all four is not verified.
2. Status is worked out from the evidence every time, never stored: verified, out of date (older than 14 days), indicative (incomplete or future-dated evidence) or not available.
3. Analysis and wording read only verified figures. A missing figure can silence a finding. It cannot create one.
4. Nothing is defaulted. An empty field stays empty and prints as "n/a".
5. A final report is refused while any blocking flag is open, any warning is unacknowledged, or any figure in the text cannot be traced to verified evidence. The server repeats these checks before it renders the PDF.
6. Competitors are chosen by a written rule (the first three to five businesses in the same trade that Google shows for the stated search, leaving out advertisements, directories and listings with no reviews), and the search is printed in the report.
7. Reports hold numbers only. No reviewer is quoted or named. Competitors are described by their figures and nothing else.
8. Case files for real businesses stay on the operator's device. `data/benchmark/cases/` is ignored by git because the repository is public.

## Operating requirements to disclose

- A person must do the checking, on a phone or computer with an ordinary browser. There is no automated mode.
- Figures are a snapshot. The report states the date and is refused once the core figures are more than 14 days old.
- Review dates on Google are relative ("3 weeks ago"), so recency is reported in ranges.
- Before the first paid report, have a lawyer read the report template and the method section once. The position on republishing a small number of publicly displayed figures is reasoned, not settled.
