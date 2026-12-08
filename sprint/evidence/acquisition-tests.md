# Data acquisition field test: Reputation Benchmark

Date: 8 December 2026. Branch: sprint/feasibility-delivery. Raw commands and statuses: `acquisition-raw.md`.

## Method

Five businesses from `research/prospect-list-v2.csv`: p01 Alpha & Omega Air Conditioning (Kirrawee, HVAC), p02 Pipe Perfection Plumbers (Marrickville, plumber), p23 Innogy Electrical (Bondi, electrician), p24 Roof Ranger (Penrith, roofer), p43 A One Korean Painting (Ryde, painter). For each, in order: own website, ABN Lookup, Google Maps link, Places API, third-party reputation signals (WebSearch), competitor candidates. One or two attempts per source. A blocked source is recorded as a result and not worked around. No Google page was scraped or automated, no business was contacted, no forms were filled. No Google rating, review count or other Google figure was read at any point. Anything seen on third-party pages is recorded only in the private, gitignored case folder, as indicative.

## Environment

Cloud sandbox with a restricted outbound network (agent proxy with an allowlist). `curl` to non-allowlisted hosts returns `CONNECT tunnel failed, response 403`. WebFetch fails with a DNS error (`ENOTFOUND`) for the same hosts. WebSearch works (US-only index) and returns summaries of pages; those summaries are not the pages. Results here describe this sandbox, not what an operator on an ordinary connection would see.

## Per business

The same pattern held for all five, with differences only in step 5.

| Business | Source | Tried | Outcome | Yields |
|---|---|---|---|---|
| All five | Own website | curl + WebFetch on the website | Blocked (curl 403 at proxy; WebFetch ENOTFOUND). 5 of 5 | Nothing. Identity not confirmed from the business's own site |
| All five | ABN Lookup | curl search URL, all five; WebFetch, p01 only (host-level DNS failure, not repeated) | Blocked. 5 of 5 | Nothing from the register |
| p02 | ABN via WebSearch | One search | Not available from Lookup; an ABN appeared on third-party pages | One candidate ABN, third-party, to be confirmed on ABN Lookup. Recorded in private notes |
| p01, p23, p24, p43 | ABN via WebSearch | One search each | Not available | No ABN found. Search surfaced other businesses' ABNs only |
| All five | Google Maps link | curl on `/maps/search/?api=1&query=...` (all five); WebFetch on the same URL (p01 only) | Blocked (curl 403 at proxy; WebFetch ENOTFOUND). Not pursued further | Nothing. Manual only |
| All five | Places API | One curl to `https://places.googleapis.com/` | Reachable: HTTP 404 (no path, no key). No API key configured, none used | Nothing. The Places terms bar storing ratings in any case |
| p01 | Third-party presence | WebSearch "... reviews" | Pages not opened. Search summaries indicate Birdeye and Houzz pages | Presence only; figures in private notes |
| p02 | Third-party presence | WebSearch | Not opened. Summaries indicate Trustpilot, Houzz, Oneflare, Top4 | Presence only; figures in private notes |
| p23 | Third-party presence | WebSearch | Not opened. Only a referral directory (TradeRefer) and a press release surfaced | Presence in one directory; figure in private notes. A directory restating a Google figure is not a Google reading |
| p24 | Third-party presence | WebSearch | No page for this business found | Nothing |
| p43 | Third-party presence | WebSearch | Not opened. Summaries indicate Birdeye, Top4, Poyst pages. One directory gives a different suburb from the research file | Presence only; suburb to be checked by the operator |
| All five | Competitor selection | Not attempted by design | Manual only: depends on Google's result order | Suggested queries below; candidate names in private notes, not a selection |

Suggested operator searches: p01 "air conditioning sutherland shire"; p02 "plumber marrickville"; p23 "electrician bondi"; p24 "roofer penrith"; p43 "painter ryde".

## Summary against what the benchmark needs

"Obtained automatically" means a value usable in a report under the protocol (a verified figure). Indicative third-party items do not count.

| Data item | Obtained automatically | Needs operator |
|---|---|---|
| Identity (matched to own website or listing) | 0 of 5 | 5 of 5 |
| ABN (confirmed on ABN Lookup) | 0 of 5 (1 candidate ABN seen on third-party pages, p02, unconfirmed) | 5 of 5 |
| Google rating | 0 of 5 | 5 of 5 |
| Google review count | 0 of 5 | 5 of 5 |
| Newest review age | 0 of 5 | 5 of 5 |
| Owner replies in last 10 | 0 of 5 | 5 of 5 |
| Low reviews in last 10 | 0 of 5 | 5 of 5 |
| Competitor selection | 0 of 5 | 5 of 5 |
| Competitor figures | 0 of 5 | 5 of 5 |
| Third-party platform presence | 0 of 5 verified; presence indicated by search summaries for 4 of 5 (pages not opened) | 5 of 5 to open and confirm |

## Pipeline result per case

Cases are in `data/benchmark/cases/` (gitignored). Operator left blank, identity unconfirmed, every Google metric unavailable, no competitors added.

| Case | Blocking flags | Refused to issue | Worksheet items outstanding | Operator minutes (worksheet command) |
|---|---|---|---|---|
| RB-FT-20261208-P01 | 4 | Yes (exit 1) | 8 | 21 |
| RB-FT-20261208-P02 | 4 | Yes (exit 1) | 8 | 21 |
| RB-FT-20261208-P23 | 4 | Yes (exit 1) | 8 | 21 |
| RB-FT-20261208-P24 | 4 | Yes (exit 1) | 8 | 21 |
| RB-FT-20261208-P43 | 4 | Yes (exit 1) | 8 | 21 |
| Total | 20 | 5 of 5 | 40 | 105 |

The four flags in every case: no operator name, identity not confirmed, subject rating and review count not verified, 0 of 3 required competitors verified.

The 21 minutes is the tool's own estimate (re-run after the worksheet was changed to count the competitor work that has not started): about 6 minutes for the subject, 3 to choose the competitors from the search results, and 3.7 for each of the three competitors still required. These are estimates built into the tool, not timings: nobody has yet done this on live listings with a stopwatch. Checking the listings is also only part of the job. Writing the note, the hand-over and the walk-through are counted separately in `sprint/commercial/01-commercial-model.md`, which puts a whole Benchmark at about 2 hours in the base case.
