"use client";

import { isVerified, worksheet } from "@/lib/benchmark/protocol";
import { readiness } from "@/lib/benchmark/checks";
import type { BenchmarkCase, BusinessRecord, Flag, Metric, MetricStatus } from "@/lib/benchmark/types";
import { Chip } from "../ui";

export const STEPS = [
  { key: "request", label: "Request" },
  { key: "identify", label: "Identify" },
  { key: "competitors", label: "Competitors" },
  { key: "figures", label: "Figures" },
  { key: "check", label: "Check" },
  { key: "report", label: "Report" },
] as const;
export type StepKey = (typeof STEPS)[number]["key"];

export type Update = (mutate: (c: BenchmarkCase) => void) => void;

export const subjectOf = (c: BenchmarkCase) => c.businesses.find((b) => b.role === "subject");
export const competitorsOf = (c: BenchmarkCase) => c.businesses.filter((b) => b.role === "competitor");

/** A metric the operator explicitly marked as not visible (not the untouched default). */
export const markedUnavailable = (m: Metric<unknown>) => m.value === null && !!m.unavailableReason && m.unavailableReason !== "not checked";

const STATUS: Record<MetricStatus, { label: string; tone: "good" | "warn" | "info" | "neutral" }> = {
  verified: { label: "Verified", tone: "good" },
  stale: { label: "Out of date", tone: "warn" },
  indicative: { label: "Indicative", tone: "info" },
  unavailable: { label: "Not available", tone: "neutral" },
};

export function StatusChip({ status, untouched = false }: { status: MetricStatus; untouched?: boolean }) {
  if (status === "unavailable" && untouched) return <Chip tone="neutral">Not recorded</Chip>;
  return <Chip tone={STATUS[status].tone}>{STATUS[status].label}</Chip>;
}

export const fmtWhen = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" }).format(new Date(iso))
    : "";

/** Is each step done enough to move on? Used only for the step markers. */
export function stepDone(c: BenchmarkCase, now: string): Record<StepKey, boolean> {
  const s = subjectOf(c);
  const comps = competitorsOf(c);
  const items = worksheet(c, now);
  const ready = readiness(c, now);
  return {
    request: !!(c.request.businessName.trim() && c.request.suburb.trim() && c.request.industry.trim() && c.operator.trim()),
    identify: !!s?.identity.confirmed,
    competitors: !!c.searchQuery.trim() && comps.filter((b) => b.identity.confirmed).length >= 3,
    figures: items.filter((i) => i.required && i.key !== "identity").every((i) => i.status === "verified") && comps.filter((b) => isVerified(b.google.rating, now)).length >= 3,
    check: ready.canIssue,
    report: c.status === "issued",
  };
}

/** Which step fixes a flag. */
export function stepForFlag(f: Flag, c: BenchmarkCase): StepKey {
  const b: BusinessRecord | undefined = f.businessId ? c.businesses.find((x) => x.id === f.businessId) : undefined;
  const id = f.id;
  if (id === "operator.missing") return "request";
  if (id === "search.missing" || id === "competitors.max" || id === "subject.count") return "competitors";
  if (id === "note.numbers") return "check";
  if (id === "competitors.min") return competitorsOf(c).filter((x) => x.identity.confirmed).length < 3 ? "competitors" : "figures";
  if (id === "subject.core") return "figures";
  if (b && (id.endsWith(".identity") || id.endsWith(".url") || id.endsWith(".name") || id.endsWith(".duplicate") || id.endsWith(".selection"))) {
    return b.role === "subject" ? "identify" : "competitors";
  }
  return "figures";
}

export function outstanding(c: BenchmarkCase, now: string) {
  const items = worksheet(c, now).filter((i) => i.required && i.status !== "verified");
  const ready = readiness(c, now);
  return { toRecord: items.length, blocking: ready.blocks.length, warnings: ready.openWarnings.length, canIssue: ready.canIssue };
}

export function CaseStatusChip({ c, canIssue }: { c: BenchmarkCase; canIssue: boolean }) {
  if (c.status === "issued") return <Chip tone="field">Issued</Chip>;
  if (canIssue) return <Chip tone="good">Ready to issue</Chip>;
  return <Chip tone="warn">In progress</Chip>;
}

/** Outbound link styled as a large button; always a new tab. */
export function OpenLink({ href, children, primary = false }: { href: string; children: React.ReactNode; primary?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`ws-tap inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 py-2 text-center text-[0.9375rem] font-semibold leading-snug ${primary ? "ws-btn-field" : "ws-btn-secondary"}`}
    >
      {children}
      <span aria-hidden="true">↗</span>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
