"use client";

import { readiness } from "@/lib/benchmark/checks";
import { remainingMinutes, worksheet } from "@/lib/benchmark/protocol";
import type { BenchmarkCase, Flag } from "@/lib/benchmark/types";
import { Card, Field, TextArea, WsButton } from "../ui";
import { STEPS, stepForFlag, type StepKey, type Update } from "./shared";

export function CheckStep({ c, now, update, go }: { c: BenchmarkCase; now: string; update: Update; go: (k: StepKey) => void }) {
  const ready = readiness(c, now);
  const minutes = remainingMinutes(worksheet(c, now));
  const warns = ready.flags.filter((f) => f.severity === "warn");
  const infos = ready.flags.filter((f) => f.severity === "info");
  const stepLabel = (k: StepKey) => STEPS.find((s) => s.key === k)?.label ?? k;

  const flagLink = (f: Flag) => {
    const k = stepForFlag(f, c);
    if (k === "check") return null;
    return (
      <WsButton size="sm" className="mt-2" onClick={() => go(k)}>
        Go to {stepLabel(k)}
      </WsButton>
    );
  };

  return (
    <div className="grid gap-4">
      <Card className="p-4 sm:p-5" raised>
        <p className="text-[1.0625rem] font-semibold text-ink" data-testid="check-summary">
          {ready.canIssue
            ? "Ready to issue. Nothing blocks a final PDF."
            : `${ready.blocks.length} blocking ${ready.blocks.length === 1 ? "item" : "items"} and ${ready.openWarnings.length} ${ready.openWarnings.length === 1 ? "warning" : "warnings"} to acknowledge.`}
        </p>
        <p className="mt-1 text-[0.9375rem] text-ink-soft">{minutes > 0 ? `About ${minutes} ${minutes === 1 ? "minute" : "minutes"} of checking left.` : "All the checking on the worksheet is done."}</p>
      </Card>

      {ready.blocks.length ? (
        <section aria-labelledby="blocks-h">
          <h3 id="blocks-h" className="mb-2 text-[1rem] font-semibold text-ink">
            Must be fixed before issuing
          </h3>
          <ul className="grid gap-2">
            {ready.blocks.map((f) => (
              <li key={f.id} className="rounded-sm border border-[#f0c9bf] bg-[#fbe9e4] px-4 py-3">
                <p className="text-[0.9375rem] font-semibold text-signal-ink">{f.message}</p>
                <p className="mt-1 text-[0.875rem] text-ink">{f.fix}</p>
                {flagLink(f)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {warns.length ? (
        <section aria-labelledby="warns-h">
          <h3 id="warns-h" className="mb-2 text-[1rem] font-semibold text-ink">
            Read and acknowledge
          </h3>
          <ul className="grid gap-2">
            {warns.map((f) => {
              const ack = c.acknowledged.includes(f.id);
              return (
                <li key={f.id} className={`rounded-sm border px-4 py-3 ${ack ? "border-line bg-ground-raised" : "border-[#f3d9a8] bg-[#fdf1dc]"}`}>
                  <p className="text-[0.9375rem] font-semibold text-stamp-ink">{f.message}</p>
                  <p className="mt-1 text-[0.875rem] text-ink">{f.fix}</p>
                  <label className="ws-check mt-2">
                    <input
                      type="checkbox"
                      checked={ack}
                      onChange={(e) =>
                        update((d) => {
                          d.acknowledged = e.target.checked ? [...new Set([...d.acknowledged, f.id])] : d.acknowledged.filter((x) => x !== f.id);
                        })
                      }
                    />
                    <span>I have checked this</span>
                  </label>
                  {flagLink(f)}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {infos.length ? (
        <section aria-labelledby="infos-h">
          <h3 id="infos-h" className="mb-2 text-[1rem] font-semibold text-ink">
            For your information
          </h3>
          <ul className="grid gap-2">
            {infos.map((f) => (
              <li key={f.id} className="rounded-sm border border-line bg-ground-raised px-4 py-3 text-[0.9375rem]">
                <p className="text-ink">{f.message}</p>
                <p className="mt-1 text-[0.875rem] text-ink-soft">{f.fix}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Card className="p-4 sm:p-5">
        <Field
          label="Your note for the summary (optional)"
          htmlFor="op-note"
          hint="A few sentences in your own words, with no numbers. The report prints every verified figure itself, with its source."
        >
          <TextArea id="op-note" value={c.operatorNote ?? ""} onChange={(e) => update((d) => void (d.operatorNote = e.target.value))} />
        </Field>
      </Card>
    </div>
  );
}
