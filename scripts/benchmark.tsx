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

const [cmd, file, out] = process.argv.slice(2);
const flag = (name: string) => process.argv.includes(name);
const opt = (name: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : undefined; };
if (!cmd || !file) { console.error("usage: benchmark.tsx check|worksheet|pdf <case.json> [out.pdf]"); process.exit(2); }
const c = JSON.parse(readFileSync(file, "utf8")) as BenchmarkCase;
const asOf = opt("--as-of") ?? new Date().toISOString();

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
    if (!out) { console.error("pdf needs an output path"); process.exit(2); }
    if (!ready.canIssue && !flag("--allow-draft")) { console.error("Refusing to issue: resolve the flags above, or pass --allow-draft for a watermarked draft."); process.exit(1); }
    const report = buildReport(c, asOf);
    const stray = verifyReport(report);
    if (stray.length) { console.error("Refusing to issue: figures in the text are not in the verified evidence:", stray); process.exit(1); }
    writeFileSync(out, await renderBenchmarkPdf(report));
    console.log(`wrote ${out} (${report.draft ? "DRAFT" : "final"}), ${report.evidence.length} evidence rows, ${report.opportunities.length} opportunities`);
  }
}
main().catch((e) => { console.error(e instanceof Error && e.name === "BenchmarkError" ? `Cannot build a report: ${e.message}` : e); process.exit(1); });
