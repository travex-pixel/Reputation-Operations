/**
 * Reputation Benchmark command line.
 *   npx tsx scripts/benchmark.tsx check     <case.json> [--as-of ISO]
 *   npx tsx scripts/benchmark.tsx worksheet <case.json>
 *   npx tsx scripts/benchmark.tsx pdf       <case.json> <out.pdf> [--allow-draft]
 * A final PDF is refused while any blocking flag or unacknowledged warning remains.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { readiness } from "../src/lib/benchmark/checks";
import { PROTOCOL, googleSearchUrl, outstandingMinutes, worksheet } from "../src/lib/benchmark/protocol";
import { buildReport, verifyReport } from "../src/lib/benchmark/report";
import { renderBenchmarkPdf } from "../src/lib/benchmark/pdf/render";
import type { BenchmarkCase } from "../src/lib/benchmark/types";

import { parseBenchmarkCase } from "../src/lib/benchmark/validate";

const USAGE = "usage: benchmark.tsx check|worksheet|pdf <case.json> [out.pdf] [--allow-draft] [--as-of ISO]";
const stop = (message: string, code = 2): never => {
  console.error(message);
  process.exit(code);
};
// Positional arguments are the ones that are not options, so "--allow-draft" can never be taken for a file name.
const argv = process.argv.slice(2);
const positional: string[] = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--as-of") i++;
  else if (!argv[i].startsWith("--")) positional.push(argv[i]);
}
const [cmd, file, out] = positional;
const flag = (name: string) => argv.includes(name);
const opt = (name: string) => { const i = argv.indexOf(name); return i > -1 ? argv[i + 1] : undefined; };
if (!cmd || !file || !["check", "worksheet", "pdf"].includes(cmd)) stop(USAGE);

let raw: unknown;
try {
  raw = JSON.parse(readFileSync(file, "utf8"));
} catch (e) {
  stop(`Cannot read ${file}: ${e instanceof Error ? e.message : "not valid JSON"}`);
}
// The same shape check the workspace and the PDF route use. A text value where a number belongs stops here.
const parsed = parseBenchmarkCase(raw);
if (!parsed.ok) stop(`Not a valid benchmark case: ${parsed.error}.`);
const c: BenchmarkCase = (parsed as { ok: true; value: BenchmarkCase }).value;
const pinned = opt("--as-of");
if (pinned !== undefined && Number.isNaN(new Date(pinned).getTime())) stop("--as-of must be a date, for example 2026-12-08T10:00:00+11:00");
const asOf = pinned ?? new Date().toISOString();
// A pinned date exists to rebuild the fictional sample and to test. For a real case it could pass old figures off as
// current, so a real case built with a pinned date is always marked as a draft.
const pinnedReal = pinned !== undefined && !c.illustrative;

async function main() {
  const ready = readiness(c, asOf);
  if (cmd === "check" || cmd === "pdf") {
    for (const f of ready.flags) console.log(`${f.severity.toUpperCase().padEnd(5)} ${f.message}\n      fix: ${f.fix}`);
    console.log(`\n${ready.blocks.length} blocking, ${ready.openWarnings.length} unacknowledged warnings. ${ready.canIssue ? "READY TO ISSUE." : "NOT READY."}`);
  }
  if (cmd === "check" && !ready.canIssue) process.exitCode = 1;
  if (cmd === "worksheet") {
    const items = worksheet(c, asOf);
    let last = "";
    for (const i of items) {
      if (i.business !== last) { console.log(`\n${i.role === "subject" ? "SUBJECT" : "COMPETITOR"}: ${i.business}\n  open: ${i.openUrl}`); last = i.business; }
      console.log(`  [${i.status === "verified" ? "x" : " "}] ${i.label}${i.required ? " (required)" : ""}: ${i.instruction}`);
    }
    const have = c.businesses.filter((b) => b.role === "competitor").length;
    if (have < PROTOCOL.minCompetitors) console.log(`\nCOMPETITORS: ${have} added, at least ${PROTOCOL.minCompetitors} needed.\n  search: "${c.searchQuery}"\n  open: ${googleSearchUrl(c.searchQuery)}\n  [ ] Add the first ${PROTOCOL.minCompetitors} to ${PROTOCOL.maxCompetitors} businesses in the same trade, in the order shown, leaving out advertisements, directories and listings with no reviews.`);
    console.log(`\nEstimated manual time remaining: about ${outstandingMinutes(c, asOf)} minutes (an estimate, not yet timed on live listings).`);
  }
  if (cmd === "pdf") {
    if (!out) stop("pdf needs an output path");
    if (!ready.canIssue && !flag("--allow-draft")) { console.error("Refusing to issue: resolve the flags above, or pass --allow-draft for a watermarked draft."); process.exit(1); }
    const built = buildReport(c, asOf);
    const report = pinnedReal ? { ...built, draft: true } : built;
    if (pinnedReal) console.log("--as-of was given for a real case, so this PDF is marked as a draft. Leave --as-of out to issue it.");
    const stray = verifyReport(report);
    if (stray.length) { console.error("Refusing to issue: figures in the text are not in the verified evidence:", stray); process.exit(1); }
    writeFileSync(out!, await renderBenchmarkPdf(report));
    console.log(`wrote ${out} (${report.draft ? "DRAFT" : "final"}), ${report.evidence.length} evidence rows, ${report.opportunities.length} opportunities`);
  }
}
main().catch((e) => { console.error(e instanceof Error && e.name === "BenchmarkError" ? `Cannot build a report: ${e.message}` : e); process.exit(1); });
