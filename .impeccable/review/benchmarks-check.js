/**
 * Benchmarks workflow check. Drives one benchmark end to end through the
 * workspace UI with fictional businesses, at 390x844 and 1280x900.
 *
 *   node .impeccable/review/benchmarks-check.js [baseUrl] [resultsMd]
 *
 * Needs a running dev server with no WORKSPACE_PASSCODE (or an unlocked one).
 * Screenshots go to SHOTS (390px, one per step).
 */
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://localhost:3200";
const OUT_MD = process.argv[3] || path.join(__dirname, "../../sprint/tests/workspace-benchmarks-results.md");
const SHOTS = process.env.SHOTS || "/tmp/claude-0/s/975881066397/scratchpad/bench-ui";
const TMP = process.env.TMPDIR_BENCH || SHOTS;
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (vp, name, pass, detail = "") => {
  results.push({ vp, name, pass: !!pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} [${vp}] ${name}${detail ? ` (${detail})` : ""}`);
};

const SUBJECT = { name: "Fictional Pipeworks Test Co", suburb: "Testville", trade: "plumber", url: "https://www.google.com/maps/place/Fictional+Pipeworks+Test+Co" };
const COMPS = [
  { pos: "1", name: "Imaginary Drains Pty", suburb: "Testville", rating: "4.8", count: "120", newest: "within the last week", replies: 8 },
  { pos: "2", name: "Pretend Plumbing Group", suburb: "Mockton", rating: "4.6", count: "75", newest: "1 to 4 weeks ago", replies: 6 },
  { pos: "3", name: "Sample Pipes and Sons", suburb: "Testville", rating: "4.9", count: "210", newest: null /* could not see */, replies: 9 },
  { pos: "4", name: "Dummy Hot Water", suburb: "Fakeham", rating: "4.5", count: "8", newest: "3 to 5 months ago", replies: 3 },
];

async function noPrefilledNumbers(page) {
  return page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll("main input, main select, main textarea")) {
      if (["checkbox", "radio", "file", "hidden"].includes(el.type)) continue;
      if (/\d/.test(el.value)) bad.push(`${el.id || el.getAttribute("aria-label") || el.tagName}=${el.value}`);
    }
    return bad;
  });
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const pdfPages = (file) => {
  const out = execFileSync("pdfinfo", [file]).toString();
  return Number(/Pages:\s+(\d+)/.exec(out)?.[1] ?? 0);
};
const pdfText = (file) => {
  try {
    return execFileSync("pdftotext", [file, "-"]).toString();
  } catch {
    return "";
  }
};

async function run(vpName, viewport) {
  const mobile = viewport.width < 768;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await context.newPage();
  page.on("dialog", (d) => d.accept());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const shot = async (name) => {
    if (mobile) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
  };
  const stepCheck = async (label) => {
    const ov = await overflow(page);
    check(vpName, `no horizontal overflow: ${label}`, ov <= 0, `${ov}px`);
  };
  const steps = page.getByRole("navigation", { name: "Benchmark steps" });
  const goStep = (name) => steps.getByRole("button", { name: new RegExp(name) }).click();

  // Fresh start
  await page.goto(`${BASE}/workspace/benchmarks`);
  await page.evaluate(() => localStorage.removeItem("reputrail.benchmarks.v1"));
  await page.reload();
  await page.getByRole("button", { name: "New benchmark" }).waitFor();

  // Navigation placement
  const navLabels = await page.locator(mobile ? 'nav[aria-label="Workspace sections"] a' : 'nav[aria-label="Workspace"] a').allInnerTexts();
  check(vpName, "nav: Benchmarks is first after Overview", navLabels[0] === "Overview" && navLabels[1] === "Benchmarks", navLabels.slice(0, 3).join(", "));
  await shot("00-list-empty");
  await stepCheck("list (empty)");

  // 1. Request
  await page.getByRole("button", { name: "New benchmark" }).click();
  await page.waitForURL(/\/workspace\/benchmarks\/RB-/);
  await page.locator("#rq-name").waitFor();
  let bad = await noPrefilledNumbers(page);
  check(vpName, "request: no input pre-filled with a number", bad.length === 0, bad.join("; "));
  await page.fill("#rq-name", SUBJECT.name);
  await page.fill("#rq-suburb", SUBJECT.suburb);
  await page.fill("#rq-industry", SUBJECT.trade);
  await page.fill("#rq-contact-name", "Pat Example");
  await page.fill("#rq-contact", "pat@example.invalid");
  await page.selectOption("#rq-channel", "test");
  await page.fill("#rq-operator", "Test Operator");
  await stepCheck("request");
  await shot("01-request");

  // Report step reached early: final PDF must be unavailable while blocking flags exist
  await goStep("Report");
  await page.getByRole("button", { name: "Download draft" }).waitFor();
  const finalBtnEarly = await page.getByRole("button", { name: "Download PDF" }).count();
  check(vpName, "report: final PDF unavailable while blocking flags exist", finalBtnEarly === 0 && (await page.getByTestId("not-ready").count()) === 1);
  {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download draft" }).click()]);
    const f = path.join(TMP, `draft-${vpName}.pdf`);
    await dl.saveAs(f);
    const head = fs.readFileSync(f).subarray(0, 4).toString();
    check(vpName, "report: draft PDF downloads and is marked DRAFT", head === "%PDF" && /DRAFT/.test(pdfText(f)), `${dl.suggestedFilename()}, ${pdfPages(f)} pages`);
  }

  // 2. Identify
  await goStep("Identify");
  await page.locator("#id-url").waitFor();
  bad = await noPrefilledNumbers(page);
  check(vpName, "identify: no input pre-filled with a number", bad.length === 0, bad.join("; "));
  const confirmBtn = page.getByRole("button", { name: "Confirm this is the right business" });
  check(vpName, "identify: confirm disabled before link and ticks", await confirmBtn.isDisabled());
  const searchHref = await page.getByRole("link", { name: /Search Google for/ }).getAttribute("href");
  check(vpName, "identify: Google search link opens Maps search in a new tab", /google\.com\/maps\/search\//.test(searchHref) && (await page.getByRole("link", { name: /Search Google for/ }).getAttribute("target")) === "_blank");
  await page.fill("#id-url", SUBJECT.url);
  for (const cb of await page.locator('fieldset:has(legend:text("What you checked")) input[type=checkbox]').all()) await cb.check();
  await confirmBtn.click();
  const confirmedText = await page.getByText(/Confirmed by Test Operator/).count();
  check(vpName, "identify: confirmation stamps operator and time", confirmedText === 1);
  await stepCheck("identify");
  await shot("02-identify");

  // 3. Competitors
  await goStep("Competitors");
  await page.locator("#cp-query").waitFor();
  await page.getByRole("button", { name: /^Use “/ }).click();
  check(vpName, "competitors: suggested search uses trade and area", (await page.inputValue("#cp-query")) === "plumber testville");
  for (let i = 0; i < COMPS.length; i++) {
    const c = COMPS[i];
    await page.getByRole("button", { name: "Add competitor" }).click();
    if (i === 0) {
      bad = await noPrefilledNumbers(page);
      check(vpName, "competitors: new competitor has no number pre-filled", bad.filter((b) => !b.startsWith("cp-query")).length === 0, bad.join("; "));
    }
    await page.locator('[id^="cp-pos-"]').last().fill(c.pos);
    await page.locator('[id^="cp-name-"]').last().fill(c.name);
    await page.locator('[id^="cp-sub-"]').last().fill(c.suburb);
    await page.locator('[id^="cp-url-"]').last().fill(`https://www.google.com/maps/place/${encodeURIComponent(c.name)}`);
    await page.locator('[id^="cp-why-"]').last().fill(`${c.pos}${["st", "nd", "rd", "th"][Math.min(3, i)]} in the search, same trade`);
    await page.locator("label.ws-check:has-text('I opened this listing') input").last().click();
  }
  const confirmedComps = await page.getByTestId("competitor-summary").count();
  check(vpName, "competitors: four added, confirmed and folded to summaries", confirmedComps === 4, `${confirmedComps}`);
  await stepCheck("competitors");
  await shot("03-competitors");

  // 4. Figures
  await goStep("Figures");
  const tabs = page.getByRole("tab");
  await tabs.first().waitFor();
  bad = await noPrefilledNumbers(page);
  check(vpName, "figures: no input pre-filled with a number (subject)", bad.length === 0, bad.join("; "));
  const untouched = await page.getByText("Not recorded", { exact: true }).count();
  check(vpName, "figures: untouched metrics show Not recorded", untouched >= 7, `${untouched}`);
  await shot("04-figures-empty");

  const saveNum = async (key, value) => {
    await page.locator(`[id$="-${key}-input"]`).fill(value);
    await page.locator(`form:has([id$="-${key}-input"]) button:has-text("Save")`).click();
  };
  const pickAge = (key, label) => page.locator(`[id$="-${key}-input"]`).selectOption({ label });
  const pickTen = (key, n) => page.locator(`[aria-labelledby$="-${key}-label"] button[aria-label="${n} of 10"]`).click();

  // Invalid rating is rejected and stores nothing
  await tabs.filter({ hasText: SUBJECT.name }).click();
  await page.locator('[id$="-rating-input"]').fill("5.7");
  await page.locator('form:has([id$="-rating-input"]) button:has-text("Save")').click();
  const err = await page.getByRole("alert").filter({ hasText: "between 1.0 and 5.0" }).count();
  check(vpName, "figures: out-of-range rating rejected", err === 1);

  await saveNum("rating", "4.2");
  await saveNum("reviewCount", "38");
  await pickAge("newestReviewAge", "1 to 2 months ago");
  await pickAge("tenthReviewAge", "about a year ago");
  await pickTen("recentLow", 3);
  await pickTen("recentReplies", 2);
  await pickTen("recentLowUnanswered", 2);
  for (const q of ["Website link shown", "Opening hours shown", "Profile claimed"]) {
    await page.locator(`[role=group][aria-labelledby$="-${{ "Website link shown": "websiteLinked", "Opening hours shown": "hoursShown", "Profile claimed": "claimed" }[q]}-label"] button:has-text("Yes")`).click();
  }
  await page.locator('[id$="-th-read"]').fill("10");
  await page.getByLabel("Praise 1").fill("turns up when booked");
  await page.getByLabel("Complaint 1").fill("slow to return calls");
  await page.getByRole("button", { name: "Save themes" }).click();
  const ratingShown = await page.locator('[data-testid$="-rating-value"]').innerText();
  const verifiedChips = await page.getByText("Verified", { exact: true }).count();
  check(vpName, "figures: subject figures saved with evidence and verified status", ratingShown === "4.2" && verifiedChips >= 10, `rating ${ratingShown}, ${verifiedChips} verified chips`);
  const stamp = await page.getByText(/Recorded .* by Test Operator/).count();
  check(vpName, "figures: recorded date and operator shown", stamp >= 7, `${stamp}`);
  await stepCheck("figures (subject)");
  await shot("05-figures-subject");

  for (const c of COMPS) {
    await tabs.filter({ hasText: c.name }).click();
    await page.locator('[id$="-rating-input"]').waitFor();
    bad = await noPrefilledNumbers(page);
    if (c === COMPS[0]) check(vpName, "figures: no input pre-filled with a number (competitor)", bad.length === 0, bad.join("; "));
    await saveNum("rating", c.rating);
    await saveNum("reviewCount", c.count);
    if (c.newest) await pickAge("newestReviewAge", c.newest);
    else {
      const row = page.locator('li:has([id$="-newestReviewAge-label"])');
      await row.getByRole("button", { name: "Could not see this" }).click();
      await row.getByLabel("Not shown on the listing").check();
      await row.getByRole("button", { name: "Record as not available" }).click();
      const shown = await page.getByText("Could not see this: not shown on the listing.").count();
      check(vpName, "figures: “Could not see this” stores a reason and no value", shown === 1);
    }
    await pickTen("recentReplies", c.replies);
    if (c === COMPS[2]) await shot("06-figures-competitor");
  }
  await stepCheck("figures (competitors)");

  // 5. Check
  await goStep("Check");
  await page.getByTestId("check-summary").waitFor();
  await shot("07-check-warnings");
  const blocksNow = await page.getByText("Must be fixed before issuing").count();
  check(vpName, "check: no blocking flags once figures are recorded", blocksNow === 0);
  await page.fill("#op-note", "Your rating of 4.2 sits below most of the group, and 99 calls a week is our guess.");
  const strayWarn = await page.getByText(/Your note contains a figure or a percentage/).count();
  check(vpName, "check: any figure in the operator note blocks issue", strayWarn === 1);
  await page.fill("#op-note", "Your rating sits below most of the group, and the recent reviews read warmly.");
  const ackBoxes = page.locator("label.ws-check:has-text('I have checked this') input");
  const nAck = await ackBoxes.count();
  for (let i = 0; i < nAck; i++) await ackBoxes.nth(i).check();
  const summary = await page.getByTestId("check-summary").innerText();
  check(vpName, "check: warnings acknowledged, case ready", /Ready to issue/.test(summary), `${nAck} acknowledged; "${summary}"`);
  await stepCheck("check");
  await shot("08-check-ready");

  // 6. Report
  await goStep("Report");
  await page.getByRole("button", { name: "Download PDF" }).waitFor();
  await page.fill("#minutes", "41");
  await stepCheck("report");
  await shot("09-report");
  {
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
    const f = path.join(TMP, `final-${vpName}.pdf`);
    await dl.saveAs(f);
    const head = fs.readFileSync(f).subarray(0, 4).toString();
    const pages = pdfPages(f);
    const name = dl.suggestedFilename();
    check(vpName, "report: final PDF starts with %PDF and has 5 or 6 pages", head === "%PDF" && (pages === 5 || pages === 6), `${name}, ${pages} pages`);
    check(vpName, "report: filename Reputation-Benchmark-<business>-<YYYY-MM-DD>.pdf", /^Reputation-Benchmark-Fictional-Pipeworks-Test-Co-\d{4}-\d{2}-\d{2}\.pdf$/.test(name), name);
    check(vpName, "report: final PDF is not watermarked DRAFT", !/DRAFT\. Not for release/.test(pdfText(f)));
  }
  await page.getByRole("button", { name: "Mark as issued" }).click();
  await page.getByRole("button", { name: "Reopen" }).waitFor();
  await goStep("Request");
  check(vpName, "issued: case is read-only", await page.locator("#rq-name").isDisabled());
  await goStep("Report");
  await page.getByRole("button", { name: "Reopen" }).click();
  await goStep("Request");
  check(vpName, "reopen: case is editable again", !(await page.locator("#rq-name").isDisabled()));

  // Export, delete, import: round trip
  const caseUrl = page.url();
  const [exp] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export case file" }).click()]);
  const expFile = path.join(TMP, `export-${vpName}.json`);
  await exp.saveAs(expFile);
  const exported = JSON.parse(fs.readFileSync(expFile, "utf8"));
  await page.getByRole("button", { name: "Delete" }).click();
  await page.waitForURL(/\/workspace\/benchmarks$/);
  await page.getByRole("button", { name: "New benchmark" }).waitFor();
  const afterDelete = await page.evaluate((id) => (JSON.parse(localStorage.getItem("reputrail.benchmarks.v1") || "{}").cases || []).some((c) => c.id === id), exported.id);
  await page.getByTestId("import-file").setInputFiles(expFile);
  await page.getByRole("status").filter({ hasText: "Imported" }).waitFor();
  const stored = await page.evaluate((id) => (JSON.parse(localStorage.getItem("reputrail.benchmarks.v1") || "{}").cases || []).find((c) => c.id === id), exported.id);
  check(vpName, "export then import round-trips a case", !afterDelete && JSON.stringify(stored) === JSON.stringify(exported) && exported.minutesSpent === 41, `${exported.businesses.length} businesses`);
  await page.goto(caseUrl);
  await page.locator("#bench-step").waitFor();
  check(vpName, "imported case opens", (await page.locator("h1").innerText()).includes(SUBJECT.name));

  // Bad import is refused
  const badFile = path.join(TMP, `bad-${vpName}.json`);
  fs.writeFileSync(badFile, JSON.stringify({ ...exported, schema: 2 }));
  await page.goto(`${BASE}/workspace/benchmarks`);
  await page.getByTestId("import-file").setInputFiles(badFile);
  const refused = await page
    .getByRole("status")
    .filter({ hasText: "schema must be 1" })
    .waitFor({ timeout: 5000 })
    .then(() => 1)
    .catch(async () => `got: ${await page.getByRole("status").allInnerTexts()}`);
  check(vpName, "import rejects a file with schema !== 1", refused === 1, refused === 1 ? "" : refused);
  await stepCheck("list (with case)");
  await shot("10-list");

  // Server: 422 for an incomplete case, plus shape and size guards
  const incomplete = { ...exported, businesses: exported.businesses.filter((b) => b.role === "subject"), acknowledged: [] };
  const r422 = await page.request.post(`${BASE}/workspace/benchmarks/pdf`, { data: { case: incomplete } });
  const j422 = r422.status() === 422 ? await r422.json() : {};
  check(vpName, "route: incomplete case refused with 422 and flags", r422.status() === 422 && Array.isArray(j422.blocks) && j422.blocks.some((f) => f.id === "competitors.min"), `${r422.status()}, ${(j422.blocks || []).map((f) => f.id).join(",")}`);
  const rDraft = await page.request.post(`${BASE}/workspace/benchmarks/pdf`, { data: { case: incomplete, draft: true } });
  check(vpName, "route: same case as draft renders a PDF", rDraft.status() === 200 && rDraft.headers()["content-type"] === "application/pdf" && rDraft.headers()["x-report-draft"] === "1");
  const rBad = await page.request.post(`${BASE}/workspace/benchmarks/pdf`, { data: { case: { schema: 1, id: "x" } } });
  check(vpName, "route: malformed case refused with 400", rBad.status() === 400);
  const rBig = await page.request.post(`${BASE}/workspace/benchmarks/pdf`, { headers: { "content-type": "application/json" }, data: JSON.stringify({ case: exported, pad: "x".repeat(300 * 1024) }) });
  check(vpName, "route: oversized body refused with 413", rBig.status() === 413);
  const rStale = await page.request.post(`${BASE}/workspace/benchmarks/pdf`, {
    data: { case: JSON.parse(JSON.stringify(exported).replace(/"observedAt":"[^"]+"/g, '"observedAt":"2026-01-01T00:00:00.000Z"')) },
  });
  check(vpName, "route: server clock re-checks freshness (stale figures refused)", rStale.status() === 422);

  // Sample and legacy surfaces
  await page.goto(`${BASE}/workspace/benchmarks`);
  await page.getByRole("button", { name: "Load the illustrative sample" }).click();
  await page.getByText("Harcourt & Vale Plumbing").first().waitFor();
  check(vpName, "sample: illustrative case loads", true);
  await page.goto(`${BASE}/workspace/audit`);
  const notice = await page.getByText("Superseded by Benchmarks. Figures here are not verified.").count();
  const link = await page.getByRole("link", { name: "Go to Benchmarks" }).getAttribute("href");
  check(vpName, "audit page: superseded notice links to Benchmarks", notice === 1 && link === "/workspace/benchmarks");
  await page.goto(`${BASE}/workspace/prospects`);
  await page.getByRole("heading", { name: "Prospects" }).waitFor();
  check(vpName, "prospects: Google lookup no longer rendered", (await page.getByText("Fill the gaps from Google").count()) === 0);

  check(vpName, "no uncaught page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await page.evaluate(() => localStorage.removeItem("reputrail.benchmarks.v1"));
  await browser.close();
}

(async () => {
  const started = new Date().toISOString();
  for (const [name, vp] of [["390", { width: 390, height: 844 }], ["1280", { width: 1280, height: 900 }]]) {
    try {
      await run(name, vp);
    } catch (e) {
      check(name, "run completed without exception", false, String(e.message || e).split("\n")[0]);
    }
  }
  const passed = results.filter((r) => r.pass).length;
  const md = [
    "# Workspace Benchmarks: UI check results",
    "",
    `Run ${started} against ${BASE} with \`node .impeccable/review/benchmarks-check.js\`. Fictional businesses only. Viewports 390x844 and 1280x900.`,
    "",
    `**${passed} of ${results.length} checks passed.**`,
    "",
    "| Viewport | Check | Result | Detail |",
    "|---|---|---|---|",
    ...results.map((r) => `| ${r.vp} | ${r.name} | ${r.pass ? "pass" : "FAIL"} | ${String(r.detail).replace(/\|/g, "/")} |`),
    "",
  ].join("\n");
  fs.mkdirSync(path.dirname(OUT_MD), { recursive: true });
  fs.writeFileSync(OUT_MD, md);
  console.log(`\n${passed}/${results.length} passed. Written to ${OUT_MD}`);
  process.exit(passed === results.length ? 0 : 1);
})();
