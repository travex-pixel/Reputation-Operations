# Design review: sample Benchmark and homepage

## 1. The report

**Verdict.** Calm, accurate and visibly honest. Every chart mark matches the JSON to about a pixel (dots 4.1–4.9, median line at 4.7, bars 28–318 on a zero baseline), and the subject stays distinct without colour: its name and value are bold and it comes first. The faults are editorial: the same findings and reply advice appear three times, page 1’s lower third is empty, and the ten-review strip, the chart for the core problem, fails in greyscale.

1. **No page numbers** (must). `BenchmarkReport.tsx:67` renders `n of N`, but nothing reaches the PDF (`pdftotext` finds no “1 of 5”). Fix it, then check the PDF itself.
2. **Said three times** (must). “Short, specific to the job, no argument…” is on p1, p3 and p4, and opportunities 1 and 2 count the same three low reviews.
   - Page 3 states findings only. Swap “What we would do” and “Effort · Start” (lines 310–314) for “What to do: recommendation 1, page 4.”
   - Retitle opportunity 2 with its real finding: “Customers say they weren’t told the plumber was running late.”
   - Merge recommendations 1 and 4 into “Reply to your last ten reviews, the two low ones first.”
   - Align Start: recommendation 3 says “This month”; pages 1 and 3 say “Ongoing”.
3. **Ten-review strip fails greyscale and colour-blind readers** (must; lines 162–177). Rust (#9A5B2E) and green (#315B49) fills both print dark, the rust and grey outlines merge, and rust against green is the deuteranopia pair. Use one channel per meaning: solid caution fill = low, outline = 4–5 stars, small tick inside = replied. Label it “grouped, not in date order” and **move it into page 1’s empty lower third** (about 50 mm). That puts both top findings on page 1 as evidence, not a score.
4. **Figures can’t be traced to a source** (must; p5, lines 400–422). There’s no link and no time, and ratings change daily.
   - Add a numbered source list: business, Maps link, “7 Dec 2026, 9:30 am AEDT”.
   - Drop the Recorded column; WHEN already gives the date. Use the 58 pt to separate the jammed “RATING REVIEWS” headers (`MATRIX_W`, line 12) and stop “10th newest” and “Low, no reply” wrapping.
   - Rename to “Low (3★ or less)” and “Low, unanswered”; swap the faint mid-dot for “–”.
   - Print the n/a sentence only when an n/a appears.
5. **Page 1 needs trimming** (should).
   - Cut “Three things stand out” (line 226); the box below repeats it. Cut the n/a note (line 252); there’s no n/a in the report.
   - Cap the summary measure at about 380 pt; it now runs about 100 characters a line.
   - Line 216 shrinks “3-5 months” to 24 pt with a 12 pt margin, lifting its caption 10 px above the others. Put all three tiles on one baseline.
6. **No median line on the review-count chart** (should; lines 127–141). The note quotes 155, but no line is drawn. Add the dashed rule (about 49% of the track) and label both median lines “competitor median” at the top. The truncated rating axis is fine with its note.
7. **“Because:” lines are vague, and one overclaims** (should; line 336).
   - “most recent reviews have no reply” → “8 of your last 10 have no reply”
   - “competitors have far more reviews” → “3 of 4 competitors have more than twice as many” (Corella has fewer)
   - “tells a different story” → “3.6 from 7 reviews, against 4.3 on Google”
8. **Labels read as a template** (should). About 45 tracked uppercase labels, plus kickers such as “1 · HOW YOU COMPARE”; `CLAUDE.md` bans kickers and `DESIGN.md` allows one tracked label.
   - Delete the kickers (lines 259, 292, 323, 368). Set in-page labels in sentence case, 8.5 pt semibold, `C.soft`.
   - Raise `C.faint` from #8A867F (3.6:1 at 7.2 pt) to #6B6B6B.
   - Widen the p3 label column from 88 to 100 pt so “DO” stops wrapping.
9. **Page 2 table repeats the charts** (should; lines 270–285). Rating and Reviews are already charted with their values. Keep “Newest review” and “Replies, last 10”, and stop the subject row bleeding 6 pt past both margins (line 277).
10. **Typography details** (could). Use en dashes in ranges (`types.ts:45–49`) and curly quotes around the search phrase. Replace “Effort: ongoing · Start: ongoing” with “Ongoing”.

## 2. The website

**Verdict.** The first phone screen covers the brief’s four points (headline, lede, the “short list” line, full-width button), and the form is short with clear, specific errors. But the primary demonstration fails on a phone: a full A4 page at 350 px leaves body text about 3 px tall, so only “4.3 / 41 / 3–5 months” is readable. The Demonstration state also promises a reply that a disconnected form can’t give.

1. **Sample illegible on a phone** (must; `Hero.tsx:42–50`). Below 640 px, show page 1’s top half (title, three figures, “Where to look first”) full width at 2×. Link it to the page images, not straight to the PDF.2. **Demonstration state contradicts the copy** (must; `RequestForm.tsx:122–127`, `Request.tsx:13`). The lede promises a reply within one working day; the notice above the first field says nothing is sent. That reads as a broken site. When the form isn’t live:
   - Button: “Continue in your email app”.
   - Under the button, one line: “This opens your email with your details filled in.”
   - Lede: “Email us these four details and a person replies within one working day.”
   - Keep the post-submit panel; it works.
3. **Sample starts below the first screen** (should; `Hero.tsx` ~20–39). It begins at about 790 of 844 px. Merge the price and reassurance lines into one (“A$190. A person checks every figure. No logins.”) so the crop shows on the first screen.
4. **Unclear who gets “pay only if useful”** (should; `Hero.tsx` ~30–37, `Pricing.tsx:13`). The hero suggests every buyer pays only if useful; the offer covers only the A$95 founding price. Write: “A$190. If you’re one of our first five, A$95, paid after you’ve read it and only if it was useful.”
5. **Three plans with equal weight** (should; `Pricing.tsx`). On a page selling one report, Watch and Managed take about 500 px on a phone. Fold them into “After the report: monthly options from A$99”, with detail in `details`.
6. **Gallery leaves out the recommendations page** (could; `Sample.tsx:20–31`). Add page 4, the brief’s “prioritised recommendations”, and make each thumbnail open its own page image.
7. **Longer than it needs to be** (could). How it works step 1 repeats the form, and step 3 repeats the Request lede. On a phone, keep the three step headings and drop their body lines (about 300 px).
