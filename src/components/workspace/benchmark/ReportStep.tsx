"use client";

import { useState } from "react";
import { readiness } from "@/lib/benchmark/checks";
import { buildReport } from "@/lib/benchmark/report";
import type { BenchmarkCase } from "@/lib/benchmark/types";
import { Card, Field, Input, WsButton } from "../ui";
import { fmtWhen, type StepKey, type Update } from "./shared";

type Problem = { error: string; items: string[] };

async function downloadPdf(c: BenchmarkCase, draft: boolean): Promise<{ ok: true } | { ok: false; problem: Problem }> {
  let res: Response;
  try {
    res = await fetch("/workspace/benchmarks/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ case: c, draft }),
    });
  } catch {
    return { ok: false, problem: { error: "Could not reach the server. Check your connection and try again.", items: [] } };
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; blocks?: { message: string }[]; openWarnings?: { message: string }[]; stray?: { figure: string }[] };
    const items = [...(body.blocks ?? []).map((f) => f.message), ...(body.openWarnings ?? []).map((f) => `Not acknowledged: ${f.message}`), ...(body.stray ?? []).map((s) => `Figure not in evidence: ${s.figure}`)];
    return { ok: false, problem: { error: body.error ?? `The server refused (${res.status}).`, items } };
  }
  const blob = await res.blob();
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "Reputation-Benchmark.pdf";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { ok: true };
}

export function ReportStep(props: { c: BenchmarkCase; now: string; update: Update; go: (k: StepKey) => void }) {
  if (props.c.businesses.filter((b) => b.role === "subject").length !== 1) return <p className="text-ink-soft">This case needs exactly one subject business before a report can be built.</p>;
  return <ReportInner {...props} />;
}

function ReportInner({ c, now, update, go }: { c: BenchmarkCase; now: string; update: Update; go: (k: StepKey) => void }) {
  const ready = readiness(c, now);
  const r = buildReport(c, now);
  const issued = c.status === "issued";
  const [busy, setBusy] = useState<"final" | "draft" | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [finalDone, setFinalDone] = useState(false);
  const [minutes, setMinutes] = useState(c.minutesSpent === undefined ? "" : String(c.minutesSpent));

  const run = async (draft: boolean) => {
    setBusy(draft ? "draft" : "final");
    setProblem(null);
    const res = await downloadPdf(c, draft);
    setBusy(null);
    if (!res.ok) setProblem(res.problem);
    else if (!draft) setFinalDone(true);
  };

  return (
    <div className="grid gap-4">
      {/* Actions first: on a phone this is what the step is for. */}
      <Card className="grid gap-3 p-4 sm:p-5" raised>
        {issued ? (
          <p className="text-[0.9375rem] text-ink">Issued {fmtWhen(c.issuedAt)}.</p>
        ) : ready.canIssue ? (
          <p className="text-[0.9375rem] text-ink">Ready. The server checks everything again before it makes the final PDF.</p>
        ) : (
          <p className="text-[0.9375rem] text-ink" data-testid="not-ready">
            Not ready for a final PDF: {ready.blocks.length} blocking {ready.blocks.length === 1 ? "item" : "items"} and {ready.openWarnings.length} {ready.openWarnings.length === 1 ? "warning" : "warnings"} to acknowledge. You can download a draft, which is marked DRAFT on every page.{" "}
            <button type="button" className="font-semibold underline underline-offset-4" onClick={() => go("check")}>
              See what is left
            </button>
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {ready.canIssue ? (
            <WsButton variant="primary" className="ws-tap" disabled={busy !== null} onClick={() => run(false)}>
              {busy === "final" ? "Preparing PDF…" : "Download PDF"}
            </WsButton>
          ) : null}
          {!issued ? (
            <WsButton className="ws-tap" disabled={busy !== null} onClick={() => run(true)}>
              {busy === "draft" ? "Preparing draft…" : "Download draft"}
            </WsButton>
          ) : null}
          {finalDone && !issued ? (
            <WsButton
              variant="field"
              className="ws-tap"
              onClick={() =>
                update((d) => {
                  d.status = "issued";
                  d.issuedAt = new Date().toISOString();
                })
              }
            >
              Mark as issued
            </WsButton>
          ) : null}
          {issued ? (
            <WsButton
              className="ws-tap"
              onClick={() =>
                update((d) => {
                  d.status = "draft";
                  delete d.issuedAt;
                })
              }
            >
              Reopen
            </WsButton>
          ) : null}
        </div>
        {finalDone && !issued ? <p className="ws-hint">Once you have sent it, mark it as issued. That locks the case.</p> : null}
        {problem ? (
          <div role="alert" className="rounded-sm border border-[#f0c9bf] bg-[#fbe9e4] px-4 py-3 text-[0.875rem] text-signal-ink">
            <p className="font-semibold">{problem.error}</p>
            {problem.items.length ? (
              <ul className="mt-1 list-disc pl-5">
                {problem.items.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <fieldset disabled={issued} className="m-0 min-w-0 border-0 p-0">
          <Field label="Minutes spent on this benchmark (optional)" htmlFor="minutes" hint="Your own total, for measuring how long a benchmark takes. Not printed.">
            <Input
              id="minutes"
              inputMode="numeric"
              autoComplete="off"
              className="max-w-[10rem]"
              value={minutes}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 4);
                setMinutes(v);
                update((d) => {
                  if (v) d.minutesSpent = Number(v);
                  else delete d.minutesSpent;
                });
              }}
            />
          </Field>
        </fieldset>
      </Card>

      {/* Preview */}
      <article className="ws-doc min-w-0 p-4 sm:p-6" aria-label="Report preview">
        {r.illustrative ? <p className="mb-3 rounded-sm bg-[#fdf1dc] px-3 py-2 text-[0.8125rem] text-stamp-ink">Illustrative sample. The businesses and every figure in it are fictional.</p> : null}
        {r.draft ? <p className="mb-3 rounded-sm bg-[#fdf1dc] px-3 py-2 text-[0.8125rem] font-semibold text-stamp-ink">DRAFT. Not for release: items remain unverified.</p> : null}
        <h3 className="text-[1.375rem] font-semibold tracking-[-0.02em] text-ink opsz-display">Reputation Benchmark: {r.preparedFor || "(no name)"}</h3>
        <p className="mt-1 text-[0.8125rem] text-ink-soft">
          {[r.industry, r.area].filter(Boolean).join(", ")} · prepared {r.preparedOn} · search “{r.searchQuery}”
        </p>

        <dl className="mt-4 grid grid-cols-3 gap-2">
          {r.keyFigures.map((k) => (
            <div key={k.label} className="min-w-0 rounded-sm border border-line bg-white px-2.5 py-2">
              <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-ink-faint">{k.label}</dt>
              <dd className="text-[1.25rem] font-semibold tabular text-ink">{k.value}</dd>
              {k.note ? <dd className="text-[0.75rem] text-ink-soft">{k.note}</dd> : null}
            </div>
          ))}
        </dl>

        <div className="mt-4 grid gap-2 text-[0.9375rem] leading-relaxed text-ink">
          {r.summary.map((s) => (
            <p key={s}>{s}</p>
          ))}
          {r.operatorNote ? <p className="italic text-ink-soft">{r.operatorNote}</p> : null}
        </div>

        <h4 className="mt-5 text-[1rem] font-semibold text-ink">Side by side</h4>
        <div className="mt-2 overflow-x-auto rounded-sm border border-line bg-white">
          <table className="ws-table">
            <thead>
              <tr>
                <th>Business</th>
                <th className="ws-num">Rating</th>
                <th className="ws-num">Reviews</th>
                <th>Newest</th>
                <th className="ws-num">Replies /10</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((row) => (
                <tr key={row.id}>
                  <td className={row.isSubject ? "font-semibold" : ""}>{row.name}</td>
                  <td className="ws-num">{row.rating === null ? "n/a" : row.rating.toFixed(1)}</td>
                  <td className="ws-num">{row.reviewCount ?? "n/a"}</td>
                  <td className="whitespace-nowrap">{row.newestAge ?? "n/a"}</td>
                  <td className="ws-num">{row.replies ?? "n/a"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-1 text-[0.75rem] text-ink-faint">Only competitors with a verified rating and review count are compared.</p>

        <h4 className="mt-5 text-[1rem] font-semibold text-ink">Top opportunities</h4>
        {r.opportunitiesNote ? <p className="mt-1 text-[0.875rem] text-ink-soft">{r.opportunitiesNote}</p> : null}
        <ol className="mt-2 grid gap-3">
          {r.opportunities.map((o, i) => (
            <li key={o.id} className="rounded-sm border border-line bg-white px-3 py-2.5">
              <p className="font-semibold text-ink">
                {i + 1}. {o.title}
              </p>
              <p className="mt-1 text-[0.875rem] text-ink">{o.finding}</p>
              <p className="mt-1 text-[0.875rem] text-ink-soft">{o.action}</p>
            </li>
          ))}
        </ol>

        <h4 className="mt-5 text-[1rem] font-semibold text-ink">What we recommend</h4>
        <ol className="mt-2 grid gap-2">
          {r.recommendations.map((x, i) => (
            <li key={x.key} className="text-[0.9375rem]">
              <span className="font-semibold text-ink">
                {i + 1}. {x.title}
              </span>{" "}
              <span className="text-ink-soft">
                {x.detail} {x.effort}, {x.when.toLowerCase()}.
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[0.75rem] text-ink-faint">The PDF also carries the method, the full evidence table with dates and links, and what was not assessed.</p>
      </article>
    </div>
  );
}
