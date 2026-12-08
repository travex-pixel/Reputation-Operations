"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { caseStore, downloadCaseFile, useBenchmarkCase, useBenchmarksHydrated } from "@/lib/benchmark/caseStore";
import { readiness } from "@/lib/benchmark/checks";
import type { BenchmarkCase } from "@/lib/benchmark/types";
import { Empty, WsButton, WsLink } from "../ui";
import { CheckStep } from "./CheckStep";
import { FiguresStep } from "./FiguresStep";
import { ReportStep } from "./ReportStep";
import { CaseStatusChip, STEPS, stepDone, type StepKey, type Update } from "./shared";
import { CompetitorsStep, IdentifyStep, RequestStep } from "./Steps";

export function BenchmarkCaseScreen({ id }: { id: string }) {
  const hydrated = useBenchmarksHydrated();
  const c = useBenchmarkCase(id);
  if (!hydrated) return <div aria-busy="true" className="h-64 animate-pulse rounded-md bg-ground-sunken" />;
  if (!c) return <Empty title="Benchmark not found" body="It may have been deleted, or it was made in another browser. Import its case file to open it here." action={<WsLink href="/workspace/benchmarks">Back to benchmarks</WsLink>} />;
  return <CaseEditor key={c.id} c={c} />;
}

function firstOpenStep(c: BenchmarkCase, now: string): StepKey {
  const done = stepDone(c, now);
  return STEPS.find((s) => !done[s.key])?.key ?? "report";
}

function CaseEditor({ c }: { c: BenchmarkCase }) {
  const router = useRouter();
  const now = new Date().toISOString();
  const [step, setStep] = useState<StepKey>(() => firstOpenStep(c, now));
  const done = stepDone(c, now);
  const ready = readiness(c, now);
  const issued = c.status === "issued";
  const idx = STEPS.findIndex((s) => s.key === step);

  const update: Update = (mutate) => {
    const next = structuredClone(c);
    mutate(next);
    caseStore.save(next);
  };

  const go = (k: StepKey) => {
    setStep(k);
    requestAnimationFrame(() => document.getElementById("bench-step")?.focus({ preventScroll: false }));
  };

  const title = c.request.businessName.trim() || "New benchmark";

  return (
    <div className="ws-bench">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <WsLink href="/workspace/benchmarks" variant="ghost" size="sm" className="-ml-2.5 mb-1">
            ← Benchmarks
          </WsLink>
          <h1 className="break-words text-[1.625rem] font-semibold tracking-[-0.025em] text-ink opsz-display md:text-[2rem]">{title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[0.8125rem] text-ink-soft">
            <CaseStatusChip c={c} canIssue={ready.canIssue} />
            <span className="font-mono">{c.id}</span>
            {c.illustrative ? <span>Illustrative: every business and figure is fictional</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <WsButton className="ws-tap" onClick={() => downloadCaseFile(c)}>
            Export case file
          </WsButton>
          <WsButton
            variant="danger"
            className="ws-tap"
            onClick={() => {
              if (window.confirm(`Delete the benchmark for ${title}? Export it first if you may need it.`)) {
                caseStore.delete(c.id);
                router.push("/workspace/benchmarks");
              }
            }}
          >
            Delete
          </WsButton>
        </div>
      </div>

      <nav aria-label="Benchmark steps" className="mb-5">
        <ol className="grid grid-cols-3 gap-2 md:grid-cols-6">
          {STEPS.map((s, i) => {
            const active = s.key === step;
            return (
              <li key={s.key}>
                <button
                  type="button"
                  onClick={() => go(s.key)}
                  aria-current={active ? "step" : undefined}
                  className={`ws-tap flex h-11 w-full items-center gap-1 rounded-sm border px-2 text-left text-[0.78125rem] font-semibold sm:gap-1.5 sm:px-2.5 sm:text-[0.8125rem] transition-colors ${
                    active ? "border-field bg-field text-ink-on-field" : "border-line bg-ground-raised text-ink-soft hover:border-ink-faint"
                  }`}
                >
                  <span aria-hidden="true" className={`tabular ${done[s.key] && !active ? "text-green-mid" : ""}`}>
                    {done[s.key] ? "✓" : `${i + 1}`}
                  </span>
                  <span className="truncate">{s.label}</span>
                  {done[s.key] ? <span className="sr-only">(done)</span> : null}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {issued ? (
        <p role="status" className="mb-4 rounded-sm border border-line bg-ground-sunken px-4 py-3 text-[0.9375rem] text-ink-soft">
          This benchmark has been issued and is read-only. Reopen it from the Report step to change anything.
        </p>
      ) : null}

      <section id="bench-step" tabIndex={-1} aria-labelledby="bench-step-title" className="outline-none">
        <h2 id="bench-step-title" className="mb-3 text-[1.25rem] font-semibold tracking-[-0.015em] text-ink">
          {idx + 1}. {stepTitle[step]}
        </h2>
        {step === "report" ? (
          <ReportStep c={c} now={now} update={update} go={go} />
        ) : (
          <fieldset disabled={issued} className="m-0 min-w-0 border-0 p-0">
            {step === "request" ? <RequestStep c={c} update={update} /> : null}
            {step === "identify" ? <IdentifyStep c={c} update={update} go={go} /> : null}
            {step === "competitors" ? <CompetitorsStep c={c} update={update} /> : null}
            {step === "figures" ? <FiguresStep c={c} now={now} update={update} go={go} /> : null}
            {step === "check" ? <CheckStep c={c} now={now} update={update} go={go} /> : null}
          </fieldset>
        )}
      </section>

      <div className="mt-6 flex gap-2">
        {idx > 0 ? (
          <WsButton className="ws-tap flex-1 md:flex-none" onClick={() => go(STEPS[idx - 1].key)}>
            <span aria-hidden="true">←</span> {STEPS[idx - 1].label}
          </WsButton>
        ) : null}
        {idx < STEPS.length - 1 ? (
          <WsButton variant="primary" className="ws-tap flex-1 md:flex-none" onClick={() => go(STEPS[idx + 1].key)}>
            <span className="sr-only">Next:</span> {STEPS[idx + 1].label} <span aria-hidden="true">→</span>
          </WsButton>
        ) : null}
      </div>
    </div>
  );
}

const stepTitle: Record<StepKey, string> = {
  request: "Who asked, and about which business",
  identify: "Find and confirm their Google listing",
  competitors: "Choose the competitors",
  figures: "Record what each listing shows",
  check: "Check before issuing",
  report: "Preview and download",
};
