"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { newCase } from "@/lib/benchmark/builders";
import { MAX_CASE_FILE_BYTES, caseStore, useBenchmarkCases, useBenchmarksHydrated, useLastOperator } from "@/lib/benchmark/caseStore";
import sample from "../../../../data/benchmark/sample-illustrative.json";
import { Card, Empty, PageHeader, WsButton } from "../ui";
import { CaseStatusChip, fmtWhen, outstanding } from "./shared";

export function BenchmarkList() {
  const hydrated = useBenchmarksHydrated();
  const cases = useBenchmarkCases();
  const lastOperator = useLastOperator();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  if (!hydrated) return <div aria-busy="true" className="h-64 animate-pulse rounded-md bg-ground-sunken" />;
  const now = new Date().toISOString();

  const create = () => {
    const c = newCase({ businessName: "", suburb: "", industry: "", receivedAt: now, channel: "website" }, lastOperator, now);
    caseStore.save(c);
    router.push(`/workspace/benchmarks/${c.id}`);
  };

  const importText = (text: string) => {
    let id: string | null = null;
    try {
      id = (JSON.parse(text) as { id?: unknown }).id as string;
    } catch {
      /* reported by importJson */
    }
    if (typeof id === "string" && caseStore.get(id) && !window.confirm(`A case with the id ${id} is already here. Replace it with the file?`)) return;
    const res = caseStore.importJson(text);
    if (res.ok) setMessage({ tone: "ok", text: `Imported ${res.case.request.businessName || res.case.id}.` });
    else setMessage({ tone: "error", text: res.error });
  };

  const loadSample = () => {
    importText(JSON.stringify(sample));
  };

  return (
    <div className="ws-bench">
      <PageHeader
        title="Benchmarks"
        lede="One case per business. You open each public Google listing and type in what it shows; nothing is fetched automatically. Cases are stored in this browser only, so export each one when you finish."
        actions={
          <>
            <WsButton variant="primary" className="ws-tap" onClick={create}>
              New benchmark
            </WsButton>
            <WsButton className="ws-tap" onClick={() => fileRef.current?.click()}>
              Import a case file
            </WsButton>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Case file to import"
              data-testid="import-file"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > MAX_CASE_FILE_BYTES) return setMessage({ tone: "error", text: "That file is too large to be a benchmark case." });
                importText(await f.text());
              }}
            />
          </>
        }
      />

      {message ? (
        <p role="status" className={`mb-4 rounded-sm px-4 py-3 text-[0.9375rem] ${message.tone === "ok" ? "bg-[#e6efe9] text-green-mid" : "bg-[#fbe9e4] text-signal-ink"}`}>
          {message.text}
        </p>
      ) : null}

      {cases.length === 0 ? (
        <Empty
          title="No benchmarks yet"
          body="Start a new one when a request comes in. To see what a finished case looks like, load the illustrative sample: every business and figure in it is fictional."
          action={
            <WsButton className="ws-tap" onClick={loadSample}>
              Load the illustrative sample
            </WsButton>
          }
        />
      ) : (
        <>
          {/* Phone: stacked cards */}
          <ul className="grid gap-3 md:hidden">
            {cases.map((c) => {
              const o = outstanding(c, now);
              return (
                <li key={c.id}>
                  <Link href={`/workspace/benchmarks/${c.id}`} className="ws-card block p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[1rem] font-semibold text-ink">{c.request.businessName || "Untitled request"}</p>
                        <p className="text-[0.8125rem] text-ink-soft">{[c.request.industry, c.request.suburb].filter(Boolean).join(", ") || "Details not entered"}</p>
                      </div>
                      <CaseStatusChip c={c} canIssue={o.canIssue} />
                    </div>
                    <p className="mt-2 text-[0.8125rem] text-ink-faint">
                      {c.status === "issued" ? "Issued" : `${o.toRecord} to record · ${o.blocking} blocking`} · updated {fmtWhen(c.updatedAt)}
                      {c.illustrative ? " · illustrative" : ""}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Wider screens: table */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Business</th>
                  <th>Updated</th>
                  <th>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((c) => {
                  const o = outstanding(c, now);
                  return (
                    <tr key={c.id}>
                      <td>
                        <CaseStatusChip c={c} canIssue={o.canIssue} />
                      </td>
                      <td>
                        <Link href={`/workspace/benchmarks/${c.id}`} className="font-semibold text-ink underline-offset-4 hover:underline">
                          {c.request.businessName || "Untitled request"}
                        </Link>
                        <div className="text-[0.8125rem] text-ink-soft">
                          {[c.request.industry, c.request.suburb].filter(Boolean).join(", ") || "Details not entered"}
                          {c.illustrative ? " · illustrative" : ""}
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-ink-soft">{fmtWhen(c.updatedAt)}</td>
                      <td className="text-ink-soft">{c.status === "issued" ? "None" : `${o.toRecord} figures to record, ${o.blocking} blocking, ${o.warnings} to acknowledge`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {!cases.some((c) => c.illustrative) ? (
            <p className="mt-4">
              <WsButton variant="ghost" className="ws-tap" onClick={loadSample}>
                Load the illustrative sample
              </WsButton>
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
