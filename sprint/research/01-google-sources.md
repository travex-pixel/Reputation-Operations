# Google sources: what Google permits for ratings, review counts and reviews

Researched 8 December 2026. Access reality: `cloud.google.com` terms were **read in full via curl** (HTML stripped with Python). `developers.google.com`, `support.google.com`, `www.google.com` and `policies.google.com` were refused by the egress proxy (curl 403) and WebFetch could not resolve them, so everything from those hosts is a **WebSearch snippet only**. Search snippets are paraphrased by the search tool; the quotes marked "(snippet)" are as the tool returned them and have not been checked against the live page. No Google API was called and nothing was scraped.

## 1. Maps Platform Terms (read in full, high confidence)

URL: https://cloud.google.com/maps-platform/terms (page lists "Previous versions (Last modified August 26, 2026)", so the current text is dated after that). Section 3.2.3 "Restrictions Against Misusing the Services":

- **No scraping, 3.2.3(a):** "Customer will not export, extract, or otherwise scrape Google Maps Content for use outside the Services. For example, Customer will not: (i) pre-fetch, index, store, reshare, or rehost Google Maps Content outside the services; (ii) bulk download ... places information ...; (iii) copy and save business names, addresses, or user reviews; or (iv) use Google Maps Content with text-to-speech services."
- **No caching, 3.2.3(b):** "Customer will not cache Google Maps Content except as expressly permitted under the Maps Service Specific Terms."
- **No creating content from it, 3.2.3(c):** "Customer will not create content based on Google Maps Content." Examples include "(iv) use latitude/longitude values from the Places API as an input for point-in-polygon analysis" and "(vii) use Google Maps Content to improve machine learning and artificial intelligence models, including to train, test, validate or fine-tune the models."
- **No re-creating Google products, 3.2.3(d):** "Customer's product or service must contain substantial, independent value and features beyond the Google products or services." Examples: no "substitute of the Google Maps Core Services, Google Maps, or Google Maps mobile apps"; no use "in a listings or directory service or to create or augment an advertising product".
- **Non-Google maps, 3.2.3(e):** "Customer will not (i) display or use Places content on a non-Google Map".
- **Licence scope, 3.1:** "non-exclusive, non-transferable, non-sublicensable, license to use the Services in Customer Application(s)". 3.2.1(b): no "sell, resell, sublicense, transfer, or distribute the Services".
- **"Customer Application":** "any web page or application (including all source code and features) that has material value independent of the Services and is owned or controlled by Customer, or that Customer is authorized to use." A PDF is not obviously a "web page or application".
- **"Google Maps Content":** "any content provided through the Services ... including map and terrain data, imagery, traffic data, and places data (including business listings)."
- **Carve-outs in the general terms:** none for ratings or reviews. The only carve-out route is the Service Specific Terms.
- **Region:** Australia has only an add-on (Google Australia Pty Ltd): Section 13A (ACCA statutory guarantees) and a liability floor of AUD1,000. It does not change the licence restrictions. A separate EEA version exists, and it is irrelevant here.

**Service Specific Terms** (https://cloud.google.com/maps-platform/terms/maps-service-terms, read in full; "Previous versions (Last modified November 24, 2026)"):

- General: "Customer will comply with the Documentation." and "Customer will attribute all the Services in accordance with the Documentation."
- Section 3 (Google ID caching): "Customer may cache the Google ID values ... For example, Customer may cache (a) place_id from Places API ..."
- Section 15 (Places API, Legacy and New): 15.1 "Customer may use Google Maps Content from the Places API in Customer Applications without a corresponding Google Map." 15.2 no use with a non-Google map. 15.3 "Customer may temporarily cache latitude and longitude values from the Places API for up to 30 consecutive calendar days, after which Customer must delete..."
- **Nothing in the Service Specific Terms permits caching or storing rating, userRatingCount or reviews.** So under 3.2.3(b) they are not cacheable. I found no wording on printed, offline or PDF use. The text speaks of "Customer Application" and attribution "in accordance with the Documentation".

## 2. Does a static PDF of API-sourced ratings comply?

**Places API route**
- *Argument for (strongest):* Section 15.1 expressly allows Places content without a map, and Google sells the rating fields for display. Fetching live, putting the figure in a bespoke report with the Google attribution the Documentation requires, and not retaining the data is "use of the Services". The Places policy page (snippet) says "When displaying Places API data without a Google Map, you must include the Google logo". That presupposes non-map display is allowed.
- *Argument against:* A PDF is a frozen copy, which is "store", "reshare" and "rehost ... outside the Services" (3.2.3(a)(i)). The report compares competitors, which arguably "creates content based on Google Maps Content" (3.2.3(c)). A benchmark sold as a standalone deliverable may fail "Customer Application" (a web page or application with material independent value). Selling it is arguably "distribute"/"resell" (3.2.1(b)). Rating plus count is not in the cacheable list.
- *My reading:* **ambiguous, leaning risky.** A live, in-app display with attribution is clearly fine. A dated, exported, sold PDF sits outside what the text expressly permits. Nothing I read says it is allowed, and "no caching" plus "no creating content" are the hooks Google would use. Only Google can resolve this, so email Maps Platform support/sales and get a written answer. I could not read the Places policy page in full.

**Human reading from the public Maps listing**
- The Maps Platform Terms do not apply to a person browsing, because they cover the Services (APIs). The Google Maps/Google Earth Additional Terms of Service do (https://www.google.com/help/terms_maps/, not read in full). Snippet: Google prohibits bulk downloads and bulk feeds of Maps content, including letting others do so for you. Using Maps to build or augment another mapping, navigation, business listings or similar dataset for a service that substitutes for or closely resembles Google Maps is prohibited. Copying content is restricted except as permitted or by law such as fair use. The snippet quoted "last modified January 27, 2026". I did not see exact wording.
- *Reading:* hand-recording 4 to 6 figures for one client report is not "bulk" and does not build a substitute dataset. Any automation, or a growing database of other businesses' ratings, moves towards the prohibited conduct. This is lower risk than the API route but **not an express permission**. The figures are also facts rather than creative expression, but I am not giving legal advice on Australian copyright or contract law. Low-medium confidence, because the primary text was not read.

## 3. Places API (New) fields (all search snippets; medium confidence)

Sources: https://developers.google.com/maps/documentation/places/web-service/place-details, .../data-fields, .../reference/rest/v1/places.
- `rating`: "A rating between 1.0 and 5.0, based on user reviews of this place." `userRatingCount`: total number of ratings.
- `reviews`: sorted by relevance, maximum 5 returned. No sort parameter found for the New API (legacy had `reviews_sort`: `most_relevant` or `newest`). So newest-first is **not available** as far as I could find. Unverified, because I could not read the page.
- Review fields: the snippets did **not** confirm the Review object's fields. Author attribution is confirmed. I could not confirm an owner-reply field, and I believe the New API has none (unverified). Treat the owner's reply as absent.
- No star-distribution or histogram field was found. I found none and could not read the full field list.
- `reviewSummary` (Gemini-generated; must show "Summarized with Gemini" and a reviews link) is listed by language and country. The snippet list for English was: Argentina, Bolivia, Brazil, Chile, Colombia, Costa Rica, Dominican Republic, Ecuador, Guatemala, India, Japan, Mexico, Paraguay, Peru, UK, US, Uruguay, Venezuela. **Australia was not in that list**, so do not plan on it. Low-medium confidence.
- `businessStatus`: Pro SKU. `nationalPhoneNumber` and `websiteUri`: Enterprise. `primaryType`: SKU not confirmed.
- **Nearby Search (New):** POST `places:searchNearby`, field mask required, `locationRestriction` circle radius 0 to 50000 m, `maxResultCount` 1 to 20, `includedTypes`, `rankPreference` POPULARITY (default) or DISTANCE. Radius and count came from a mirror page snippet.
- **Text Search (New):** POST `places:searchText`, `pageSize` max 20 (values above are coerced to 20), `nextPageToken` pagination. I did not confirm a 60-result cap, `locationBias` or `includedType` behaviour.

## 4. Pricing (snippets of Google's pricing pages, plus third-party blogs; medium-low confidence, check the live page)

- Free monthly caps per SKU (Google pricing categories page, snippet): Essentials 10,000, Pro 5,000, Enterprise 1,000 (and Enterprise + Atmosphere 1,000). Text Search Essentials (IDs Only) is unlimited. This replaced the US$200 monthly credit on 1 March 2025.
- Per 1,000 (first tier, up to 100,000): Text Search Pro $32, Enterprise $35, Enterprise + Atmosphere $40. Nearby Search Pro $32 and Enterprise $35 (third-party blogs only). Place Details Essentials $5, Pro $17, Enterprise $20, Enterprise + Atmosphere $25 (Google table snippet).
- Billing rule (blogs): a request bills at the highest SKU among the fields requested. So `rating`, `userRatingCount`, `nationalPhoneNumber` and `websiteUri` trigger Enterprise. `reviews` triggers Enterprise + Atmosphere.
- Default rate limits and quotas: **not found**.
- **Estimate for one audit** (all beyond free caps): text search to find the business ($35 per 1,000, so about $0.035) + competitor search ($0.035) + 6 Place Details at Enterprise ($0.12) = **about US$0.19**. With reviews on each detail call, the Details cost is 6 x $0.025 = $0.15, so about **US$0.22**. A real run would also pull rating and count on the search calls themselves, which would remove the need for the details calls. Within the free caps, the cost is zero at this volume.

## 5. Business Profile APIs (owner-authorised; search snippets; medium confidence)

- Access: create a Google Cloud project and submit the "Basic API Access" contact form (https://developers.google.com/my-business/content/prereqs). Eligibility per snippet: a verified, active Business Profile for 60+ days (own or client's), a business website, and a legitimate business reason. Review time: up to 14 days. Default quota 300 QPM per API once approved (0 means not approved).
- Reviews endpoint (v4 `accounts.locations.reviews.list`): returns `reviews` (with `reviewer`, `starRating`, `comment`, `createTime`, `updateTime`, `reviewReply`), `averageRating`, `totalReviewCount` and `nextPageToken`. Only valid for verified locations. Owner replies are included. I did not verify that v4 is still current.
- Agencies: snippet says managers can be granted access to client locations, but "clients must independently apply for Business Profile API access", and a third party "shouldn't request access on their client's behalf". Reply to reviews only with client authorisation. Disassociation must be offered within 7 business days of a client notice.
- **These APIs cannot return data for a business that has not granted access.** Confirmed by design (they operate on accounts and locations you own or manage), though no page I could read says it in so many words.
- OAuth scope: `https://www.googleapis.com/auth/business.manage`. This is from my background knowledge and was not seen in a snippet.

## 6. Official stance on scraping; licensed bulk data

I found **no official Google statement about third-party review-scraping services** and **no licensed bulk review dataset product** in the sources I could reach. The only authoritative text is the "No Scraping" clause above. Third-party vendor pages concede that scraping contravenes Google's terms. That absence is not proof that no product exists.

## What is clearly permitted / clearly prohibited / genuinely ambiguous

**Clearly permitted**
- Caching `place_id` indefinitely; caching lat/lng for up to 30 days.
- Using Places API content without a map (15.1), with Google attribution.
- Owner-authorised Business Profile API use for a client who applies and is approved.
- A human viewing a listing in a browser.

**Clearly prohibited**
- Caching or storing ratings, counts or reviews from the API beyond the permitted IDs and lat/lng.
- Scraping, bulk downloading, or "copy and save ... user reviews".
- Using the content with a non-Google map.
- Building a competing listings or directory product.
- Training AI models on it.
- Requesting Business Profile API access on a client's behalf.

**Genuinely ambiguous (get written confirmation from Google)**
- A static dated PDF of API-fetched ratings and counts: is it "use in a Customer Application", or a stored copy?
- Whether a bespoke competitor benchmark counts as "creating content from Google Maps Content".
- Whether manual transcription of a handful of public figures falls inside the Additional Terms' bulk or substitute-dataset clauses.
- Whether commercially selling the report counts as "distribute" or "resell".
- Whether the New API exposes owner replies, newest-first sorting or a star distribution (my reading: no).

## Source table

| Source | URL | Access method |
|---|---|---|
| Maps Platform Terms | https://cloud.google.com/maps-platform/terms | Full page via curl |
| Maps Service Specific Terms | https://cloud.google.com/maps-platform/terms/maps-service-terms | Full page via curl |
| Places API policies | developers.google.com/maps/documentation/places/web-service/policies | Search snippet |
| Place Details / data fields / REST reference | developers.google.com/maps/documentation/places/web-service/... | Search snippet |
| Nearby and Text Search reference | developers.google.com/.../nearby-search, .../searchText | Search snippet (one via mirror) |
| Review summaries | developers.google.com/.../review-summaries | Search snippet |
| Pricing and categories | developers.google.com/maps/billing-and-pricing/pricing | Search snippet plus third-party blogs |
| Google Maps/Earth Additional Terms | https://www.google.com/help/terms_maps/ | Search snippet |
| GBP prerequisites, limits, policies | developers.google.com/my-business/content/prereqs, /limits, /policies | Search snippet |
| GBP reviews reference | developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews | Search snippet |
| Scraping commentary | various vendor and legal blogs | Search snippet (secondary, not authoritative) |
| developers.google.com, support.google.com, www.google.com, policies.google.com | n/a | Unreachable (proxy 403 or DNS) |
