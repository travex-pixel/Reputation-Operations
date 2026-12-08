import { readiness } from "@/lib/benchmark/checks";
import { renderBenchmarkPdf } from "@/lib/benchmark/pdf/render";
import { buildReport, verifyReport } from "@/lib/benchmark/report";
import { parseBenchmarkCase } from "@/lib/benchmark/validate";

/**
 * POST /workspace/benchmarks/pdf  { case, draft?: boolean }
 *
 * Renders a benchmark PDF from a case held in the operator's browser. The
 * server re-checks everything with its own clock and refuses a final PDF
 * (422, flags as JSON) unless the case is issuable and every figure in the
 * prose is in the verified evidence. The case is never written to disk and
 * never logged. Covered by the /workspace passcode gate in src/proxy.ts.
 * Node runtime (the default; Cache Components forbids a `runtime` export).
 */

const MAX_BYTES = 256 * 1024;

async function readCapped(req: Request): Promise<string | null> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder().decode(buf);
}

const refuse = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function fileName(business: string, asOf: string, draft: boolean) {
  const slug = business.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "Business";
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(asOf));
  return `Reputation-Benchmark-${slug}-${day}${draft ? "-DRAFT" : ""}.pdf`;
}

export async function POST(request: Request) {
  if ((request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() !== "application/json") {
    return refuse(415, { error: "Send the case as application/json." });
  }
  const text = await readCapped(request);
  if (text === null) return refuse(413, { error: `The case is larger than ${MAX_BYTES / 1024} KB.` });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return refuse(400, { error: "The request body is not valid JSON." });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return refuse(400, { error: "Expected { case, draft }." });
  const { case: raw, draft: draftRaw } = body as { case?: unknown; draft?: unknown };
  if (draftRaw !== undefined && typeof draftRaw !== "boolean") return refuse(400, { error: "draft must be true or false." });
  const parsed = parseBenchmarkCase(raw);
  if (!parsed.ok) return refuse(400, { error: `Not a valid benchmark case: ${parsed.error}.` });
  const c = parsed.value;
  const wantDraft = draftRaw === true;

  // The server's clock, not the browser's, decides what is fresh.
  const asOf = new Date().toISOString();
  let ready: ReturnType<typeof readiness>;
  let report: ReturnType<typeof buildReport>;
  try {
    ready = readiness(c, asOf);
    if (c.businesses.filter((b) => b.role === "subject").length !== 1) {
      return refuse(422, { error: "A benchmark needs exactly one subject business.", flags: ready.blocks });
    }
    if (!wantDraft && !ready.canIssue) {
      return refuse(422, {
        error: "Not ready to issue. Resolve the blocking items and acknowledge the warnings, or download a draft.",
        blocks: ready.blocks,
        openWarnings: ready.openWarnings,
      });
    }
    const built = buildReport(c, asOf);
    // Mirrors scripts/benchmark.tsx: draft state comes from readiness inside
    // buildReport; a requested draft is always watermarked.
    report = wantDraft ? { ...built, draft: true } : built;
  } catch {
    // Deliberately no detail: the error could echo case content.
    console.error("benchmark pdf: the case could not be analysed");
    return refuse(422, { error: "This case could not be analysed. Open it in the workspace and re-check each step." });
  }
  const stray = verifyReport(report);
  if (stray.length) {
    return refuse(422, { error: "Figures in the report text are not in the verified evidence.", stray });
  }

  let pdf: Buffer;
  try {
    pdf = await renderBenchmarkPdf(report);
  } catch {
    // Deliberately no detail: the error could echo case content.
    console.error("benchmark pdf: render failed");
    return refuse(500, { error: "The PDF could not be rendered." });
  }

  return new Response(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName(report.preparedFor, asOf, report.draft)}"`,
      "Cache-Control": "no-store",
      "X-Report-Draft": report.draft ? "1" : "0",
    },
  });
}
