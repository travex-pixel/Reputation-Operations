"use client";

import { useState } from "react";
import { observed, unavailable } from "@/lib/benchmark/builders";
import { PROTOCOL, listingUrlFor, remainingMinutes, statusOf, worksheet, type WorksheetItem } from "@/lib/benchmark/protocol";
import { hasFigure } from "@/lib/benchmark/checks";
import { AGE_BANDS, emptyMetric, type BenchmarkCase, type BusinessRecord, type ListingBasics, type Metric, type OtherPlatform } from "@/lib/benchmark/types";
import { Card, Field, Input, Select, WsButton } from "../ui";
import { OpenLink, StatusChip, fmtWhen, markedUnavailable, type StepKey, type Update } from "./shared";

type GoogleKey = keyof BusinessRecord["google"];
type Kind = "rating" | "count" | "age" | "ten";
const KIND: Record<GoogleKey, Kind> = {
  rating: "rating",
  reviewCount: "count",
  newestReviewAge: "age",
  tenthReviewAge: "age",
  recentLow: "ten",
  recentReplies: "ten",
  recentLowUnanswered: "ten",
};

const REASONS = ["not shown on the listing", "could not open the listing", "fewer than 10 reviews on the listing"];

const formatValue = (kind: Kind | "bool", v: unknown) => {
  if (v === null || v === undefined) return "";
  if (kind === "rating") return (v as number).toFixed(1);
  if (kind === "age") return AGE_BANDS.find((b) => b.key === v)?.label ?? String(v);
  if (kind === "bool") return v ? "Yes" : "No";
  return String(v);
};

export function FiguresStep({ c, now, update, go }: { c: BenchmarkCase; now: string; update: Update; go: (k: StepKey) => void }) {
  const items = worksheet(c, now);
  const byBiz = c.businesses.map((b) => ({ b, items: items.filter((i) => i.businessId === b.id) }));
  const firstOpen = byBiz.find((x) => x.items.some((i) => i.required && i.status !== "verified"))?.b.id ?? c.businesses[0]?.id;
  const [selected, setSelected] = useState<string | undefined>(firstOpen);
  const current = byBiz.find((x) => x.b.id === selected) ?? byBiz[0];
  const operator = c.operator.trim();

  return (
    <div className="grid gap-4">
      <p className="text-[0.9375rem] text-ink-soft">
        Open each listing, read what it shows, and type it in. Nothing is filled in for you. If you cannot see something, say so; never guess. About {remainingMinutes(items)} minutes of checking left.
      </p>
      {!operator ? (
        <p role="alert" className="rounded-sm bg-[#fbe9e4] px-4 py-3 text-[0.9375rem] text-signal-ink">
          Add your name on the Request step first: every figure is stamped with who recorded it.{" "}
          <button type="button" className="font-semibold underline underline-offset-4" onClick={() => go("request")}>
            Go to Request
          </button>
        </p>
      ) : null}

      <div role="tablist" aria-label="Business" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {byBiz.map(({ b, items: its }) => {
          const figures = its.filter((i) => i.key !== "identity");
          const doneN = figures.filter((i) => i.status === "verified").length;
          const active = current?.b.id === b.id;
          return (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelected(b.id)}
              className={`ws-tap flex min-h-11 items-center justify-between gap-2 rounded-sm border px-3 py-2 text-left text-[0.875rem] ${
                active ? "border-field bg-field text-ink-on-field" : "border-line bg-ground-raised text-ink hover:border-ink-faint"
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold">{b.name || "(no name yet)"}</span>
                <span className={`block text-[0.75rem] ${active ? "text-ink-on-field-soft" : "text-ink-faint"}`}>{b.role === "subject" ? "The business" : "Competitor"}</span>
              </span>
              <span className="shrink-0 tabular text-[0.8125rem]">
                {doneN}/{figures.length}
              </span>
            </button>
          );
        })}
      </div>

      {current ? <BusinessCard key={current.b.id} c={c} b={current.b} items={current.items} now={now} update={update} go={go} /> : null}
    </div>
  );
}

function BusinessCard({ c, b, items, now, update, go }: { c: BenchmarkCase; b: BusinessRecord; items: WorksheetItem[]; now: string; update: Update; go: (k: StepKey) => void }) {
  const operator = c.operator.trim();
  const url = b.listingUrl.trim();
  const canRecord = !!operator && !!url;
  const setB = (mutate: (x: BusinessRecord) => void) =>
    update((d) => {
      const x = d.businesses.find((y) => y.id === b.id);
      if (x) mutate(x);
    });
  const saveGoogle = (key: GoogleKey, m: Metric<unknown>) => setB((x) => void ((x.google as unknown as Record<string, Metric<unknown>>)[key] = m));
  const record = <T,>(v: T): Metric<T> => observed(v, operator, url, new Date().toISOString(), PROTOCOL.googleSource);
  const identityOpen = items.some((i) => i.key === "identity");

  return (
    <Card className="grid gap-1 p-4 sm:p-5">
      <div className="mb-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="break-words text-[1.125rem] font-semibold text-ink">{b.name || "(no name yet)"}</h3>
          <p className="text-[0.8125rem] text-ink-soft">{b.role === "subject" ? "The business being benchmarked" : "Competitor"}{b.suburb ? `, ${b.suburb}` : ""}</p>
        </div>
        <OpenLink href={listingUrlFor(b)} primary>
          Open listing
        </OpenLink>
      </div>
      {identityOpen ? (
        <p className="mb-2 rounded-sm bg-[#fdf1dc] px-3 py-2 text-[0.875rem] text-stamp-ink">
          Not yet confirmed as the right business.{" "}
          <button type="button" className="font-semibold underline underline-offset-4" onClick={() => go(b.role === "subject" ? "identify" : "competitors")}>
            Confirm it first
          </button>
        </p>
      ) : null}
      {!url ? <p className="mb-2 text-[0.875rem] text-signal-ink">Add this business’s listing link before recording figures: it is stored as the source of each one.</p> : null}

      <ul className="grid divide-y divide-[var(--line)]">
        {items
          .filter((i) => i.key.startsWith("google."))
          .map((i) => {
            const key = i.key.slice(7) as GoogleKey;
            return (
              <li key={i.key} className="py-4">
                <MetricRow
                  id={`${b.id}-${key}`}
                  label={i.label}
                  required={i.required}
                  instruction={i.instruction}
                  kind={KIND[key]}
                  metric={b.google[key] as Metric<unknown>}
                  now={now}
                  disabled={!canRecord}
                  onSave={(v) => saveGoogle(key, record(v))}
                  onUnavailable={(reason) => saveGoogle(key, unavailable(reason))}
                  onClear={() => saveGoogle(key, emptyMetric())}
                />
              </li>
            );
          })}
      </ul>

      {b.role === "subject" ? (
        <>
          <ListingBasicsBlock b={b} now={now} disabled={!canRecord} onSave={(k, m) => setB((x) => void (x.listing = { ...(x.listing ?? { websiteLinked: emptyMetric(), hoursShown: emptyMetric(), claimed: emptyMetric() }), [k]: m }))} record={record} />
          <OtherPlatformsBlock b={b} now={now} operator={operator} setB={setB} />
          <ThemesBlock b={b} operator={operator} url={url} setB={setB} />
        </>
      ) : null}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* One metric                                                           */
/* ------------------------------------------------------------------ */

function MetricRow({
  id,
  label,
  required,
  instruction,
  kind,
  metric,
  now,
  disabled,
  onSave,
  onUnavailable,
  onClear,
}: {
  id: string;
  label: string;
  required: boolean;
  instruction: string;
  kind: Kind;
  metric: Metric<unknown>;
  now: string;
  disabled: boolean;
  onSave: (v: number | string) => void;
  onUnavailable: (reason: string) => void;
  onClear: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [cantSee, setCantSee] = useState(false);
  const status = statusOf(metric, now);
  const hasValue = metric.value !== null;
  const marked = markedUnavailable(metric);
  const showInput = (!hasValue && !marked) || editing;

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[0.9375rem] font-semibold text-ink" id={`${id}-label`}>
          {label}
          {required ? "" : <span className="font-normal text-ink-faint"> (optional)</span>}
        </h4>
        <StatusChip status={status} untouched={!hasValue && !marked} />
      </div>
      <p className="text-[0.8125rem] leading-snug text-ink-soft">{instruction}</p>

      {hasValue && !editing ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[1.375rem] font-semibold tabular text-ink" data-testid={`${id}-value`}>
            {formatValue(kind, metric.value)}
          </span>
          <span className="text-[0.8125rem] text-ink-faint">
            Recorded {fmtWhen(metric.evidence?.observedAt)}
            {metric.evidence?.observer ? ` by ${metric.evidence.observer}` : ""}
          </span>
        </div>
      ) : null}
      {marked && !editing ? <p className="text-[0.9375rem] text-ink">Could not see this: {metric.unavailableReason}.</p> : null}

      {showInput && !cantSee ? <ValueInput id={id} kind={kind} disabled={disabled} onSave={(v) => { onSave(v); setEditing(false); }} /> : null}

      {cantSee ? (
        <CantSee
          id={id}
          onCancel={() => setCantSee(false)}
          onSave={(r) => {
            onUnavailable(r);
            setCantSee(false);
            setEditing(false);
          }}
        />
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(hasValue || marked) && !editing ? (
          <WsButton size="sm" onClick={() => setEditing(true)}>
            Change
          </WsButton>
        ) : null}
        {editing ? (
          <WsButton size="sm" variant="ghost" onClick={() => setEditing(false)}>
            Keep as it was
          </WsButton>
        ) : null}
        {!cantSee && (showInput || hasValue) ? (
          <WsButton size="sm" variant="ghost" disabled={disabled} onClick={() => setCantSee(true)}>
            Could not see this
          </WsButton>
        ) : null}
        {(hasValue || marked) && !editing ? (
          <WsButton size="sm" variant="ghost" onClick={onClear}>
            Clear
          </WsButton>
        ) : null}
      </div>
    </div>
  );
}

function ValueInput({ id, kind, disabled, onSave }: { id: string; kind: Kind; disabled: boolean; onSave: (v: number | string) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  if (kind === "age") {
    return (
      <Select
        id={`${id}-input`}
        aria-labelledby={`${id}-label`}
        value=""
        disabled={disabled}
        onChange={(e) => {
          if (e.target.value) onSave(e.target.value);
        }}
      >
        <option value="">Choose how long ago…</option>
        {AGE_BANDS.map((b) => (
          <option key={b.key} value={b.key}>
            {b.label}
          </option>
        ))}
      </Select>
    );
  }

  if (kind === "ten") {
    return (
      <div role="group" aria-labelledby={`${id}-label`} className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
        {Array.from({ length: PROTOCOL.recentWindow + 1 }, (_, n) => (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onSave(n)}
            className="ws-tap ws-btn-secondary h-11 rounded-sm text-[1rem] font-semibold tabular disabled:opacity-50"
            aria-label={`${n} of ${PROTOCOL.recentWindow}`}
          >
            {n}
          </button>
        ))}
      </div>
    );
  }

  const submit = () => {
    const typed = text.trim();
    // A rating may be typed with a decimal comma. A count may carry the thousands comma Google shows ("1,234").
    const t = kind === "rating" ? typed.replace(",", ".") : typed;
    if (kind === "rating") {
      if (!/^\d(\.\d)?$/.test(t) || Number(t) < 1 || Number(t) > 5) return setError("Type the rating exactly as shown, between 1.0 and 5.0, for example 4.7.");
      onSave(Math.round(Number(t) * 10) / 10);
    } else {
      if (!/^\d{1,6}$/.test(t.replace(/[\s,]/g, ""))) return setError("Type the whole number shown, digits only.");
      onSave(Number(t.replace(/[\s,]/g, "")));
    }
    setText("");
    setError("");
  };

  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Input
        id={`${id}-input`}
        aria-labelledby={`${id}-label`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        inputMode={kind === "rating" ? "decimal" : "numeric"}
        autoComplete="off"
        disabled={disabled}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
        className="max-w-[10rem]"
      />
      <WsButton type="submit" variant="primary" className="ws-tap" disabled={disabled || !text.trim()}>
        Save
      </WsButton>
      {error ? (
        <p id={`${id}-error`} role="alert" className="basis-full text-[0.8125rem] text-signal-ink">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function CantSee({ id, onSave, onCancel }: { id: string; onSave: (r: string) => void; onCancel: () => void }) {
  const [choice, setChoice] = useState("");
  const [other, setOther] = useState("");
  const reason = choice === "other" ? other.trim() : choice;
  return (
    <fieldset className="grid gap-2 rounded-sm border border-line bg-ground-raised p-3">
      <legend className="ws-label px-1">Why could you not see it?</legend>
      {REASONS.map((r) => (
        <label key={r} className="ws-check">
          <input type="radio" name={`${id}-why`} value={r} checked={choice === r} onChange={() => setChoice(r)} />
          <span>{r.charAt(0).toUpperCase() + r.slice(1)}</span>
        </label>
      ))}
      <label className="ws-check">
        <input type="radio" name={`${id}-why`} value="other" checked={choice === "other"} onChange={() => setChoice("other")} />
        <span>Something else</span>
      </label>
      {choice === "other" ? <Input aria-label="Reason" autoComplete="off" value={other} onChange={(e) => setOther(e.target.value)} /> : null}
      <div className="flex flex-wrap gap-2">
        <WsButton variant="primary" className="ws-tap" disabled={!reason} onClick={() => onSave(reason)}>
          Record as not available
        </WsButton>
        <WsButton variant="ghost" className="ws-tap" onClick={onCancel}>
          Cancel
        </WsButton>
      </div>
    </fieldset>
  );
}

/* ------------------------------------------------------------------ */
/* Subject only: listing basics, other platforms, themes               */
/* ------------------------------------------------------------------ */

const BASICS: { key: keyof ListingBasics; label: string; help: string }[] = [
  { key: "websiteLinked", label: "Website link shown", help: "Is there a Website button or link on the listing?" },
  { key: "hoursShown", label: "Opening hours shown", help: "Are opening hours listed?" },
  { key: "claimed", label: "Profile claimed", help: "Answer No if the listing shows “Own this business?” or “Claim this business”." },
];

function ListingBasicsBlock({ b, now, disabled, onSave, record }: { b: BusinessRecord; now: string; disabled: boolean; onSave: (k: keyof ListingBasics, m: Metric<boolean>) => void; record: <T>(v: T) => Metric<T> }) {
  return (
    <section className="mt-2 border-t border-line pt-4">
      <h4 className="text-[1rem] font-semibold text-ink">Listing basics</h4>
      <ul className="mt-2 grid gap-4">
        {BASICS.map(({ key, label, help }) => {
          const m = b.listing?.[key] ?? emptyMetric<boolean>();
          return (
            <li key={key} className="grid gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.9375rem] font-semibold text-ink" id={`${b.id}-${key}-label`}>
                  {label}
                </span>
                <StatusChip status={statusOf(m, now)} untouched={m.value === null && !markedUnavailable(m)} />
              </div>
              <p className="text-[0.8125rem] text-ink-soft">{help}</p>
              <div role="group" aria-labelledby={`${b.id}-${key}-label`} className="flex flex-wrap items-center gap-2">
                {[true, false].map((v) => (
                  <button
                    key={String(v)}
                    type="button"
                    disabled={disabled}
                    aria-pressed={m.value === v}
                    onClick={() => onSave(key, record(v))}
                    className={`ws-tap h-11 min-w-[5rem] rounded-sm border px-4 text-[0.9375rem] font-semibold ${m.value === v ? "border-field bg-field text-ink-on-field" : "ws-btn-secondary"} disabled:opacity-50`}
                  >
                    {v ? "Yes" : "No"}
                  </button>
                ))}
                {m.value !== null ? (
                  <>
                    <span className="text-[0.8125rem] text-ink-faint">Recorded {fmtWhen(m.evidence?.observedAt)}</span>
                    <WsButton size="sm" variant="ghost" onClick={() => onSave(key, emptyMetric())}>
                      Clear
                    </WsButton>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function OtherPlatformsBlock({ b, now, operator, setB }: { b: BusinessRecord; now: string; operator: string; setB: (m: (x: BusinessRecord) => void) => void }) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState("");
  const [rating, setRating] = useState("");
  const [count, setCount] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const list = b.otherPlatforms ?? [];

  const save = () => {
    const r = rating.trim().replace(",", ".");
    const n = count.trim().replace(/[\s,]/g, "");
    if (!platform.trim() || !/^https?:\/\//.test(url.trim())) return setError("Give the platform name and the full link to the page you read.");
    if (r && (!/^\d(\.\d)?$/.test(r) || Number(r) < 1 || Number(r) > 5)) return setError("The rating must be between 1.0 and 5.0 with one decimal.");
    if (n && !/^\d{1,6}$/.test(n)) return setError("The review count must be a whole number.");
    if (!r && !n) return setError("Record at least the rating or the review count, or leave this out.");
    const at = new Date().toISOString();
    const src = `${platform.trim()} (public page)`;
    const entry: OtherPlatform = {
      platform: platform.trim(),
      rating: r ? observed(Number(r), operator, url.trim(), at, src) : unavailable("not shown on the page"),
      reviewCount: n ? observed(Number(n), operator, url.trim(), at, src) : unavailable("not shown on the page"),
    };
    setB((x) => void (x.otherPlatforms = [...(x.otherPlatforms ?? []), entry]));
    setPlatform("");
    setRating("");
    setCount("");
    setUrl("");
    setError("");
    setOpen(false);
  };

  return (
    <section className="mt-4 border-t border-line pt-4">
      <h4 className="text-[1rem] font-semibold text-ink">
        Another review platform <span className="font-normal text-ink-faint">(optional)</span>
      </h4>
      <p className="mt-1 text-[0.8125rem] text-ink-soft">Only if the business has a page on Facebook, ProductReview, hipages or similar that shows a rating.</p>
      {list.length ? (
        <ul className="mt-2 grid gap-2">
          {list.map((o, i) => (
            <li key={`${o.platform}-${i}`} className="flex flex-wrap items-center justify-between gap-2 rounded-sm bg-ground-sunken px-3 py-2 text-[0.9375rem]">
              <span>
                <strong>{o.platform}</strong>: {o.rating.value === null ? "no rating" : o.rating.value.toFixed(1)}, {o.reviewCount.value === null ? "count not shown" : `${o.reviewCount.value} reviews`}
              </span>
              <span className="flex items-center gap-2">
                <StatusChip status={statusOf(o.rating, now)} />
                <WsButton size="sm" variant="ghost" onClick={() => setB((x) => void (x.otherPlatforms = (x.otherPlatforms ?? []).filter((_, j) => j !== i)))}>
                  Remove
                </WsButton>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {open ? (
        <div className="mt-3 grid gap-3">
          <Field label="Platform" htmlFor={`${b.id}-op-name`}>
            <Input id={`${b.id}-op-name`} autoComplete="off" value={platform} onChange={(e) => setPlatform(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Rating shown" htmlFor={`${b.id}-op-rating`}>
              <Input id={`${b.id}-op-rating`} inputMode="decimal" autoComplete="off" value={rating} onChange={(e) => setRating(e.target.value)} />
            </Field>
            <Field label="Reviews shown" htmlFor={`${b.id}-op-count`}>
              <Input id={`${b.id}-op-count`} inputMode="numeric" autoComplete="off" value={count} onChange={(e) => setCount(e.target.value)} />
            </Field>
          </div>
          <Field label="Link to the page" htmlFor={`${b.id}-op-url`}>
            <Input id={`${b.id}-op-url`} type="url" inputMode="url" autoComplete="off" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
          {error ? (
            <p role="alert" className="text-[0.8125rem] text-signal-ink">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <WsButton variant="primary" className="ws-tap" disabled={!operator} onClick={save}>
              Save platform
            </WsButton>
            <WsButton variant="ghost" className="ws-tap" onClick={() => setOpen(false)}>
              Cancel
            </WsButton>
          </div>
        </div>
      ) : list.length < 3 ? (
        <WsButton className="ws-tap mt-3" onClick={() => setOpen(true)}>
          Add a platform
        </WsButton>
      ) : null}
    </section>
  );
}

function ThemesBlock({ b, operator, url, setB }: { b: BusinessRecord; operator: string; url: string; setB: (m: (x: BusinessRecord) => void) => void }) {
  const t = b.themes ?? { reviewsRead: 0, praise: [], complaints: [], evidence: null };
  const saved = !!t.evidence;
  const [read, setRead] = useState(saved ? String(t.reviewsRead) : "");
  const [praise, setPraise] = useState<string[]>([0, 1, 2].map((i) => t.praise[i] ?? ""));
  const [complaints, setComplaints] = useState<string[]>([0, 1, 2].map((i) => t.complaints[i] ?? ""));
  const [error, setError] = useState("");

  const save = () => {
    const n = read.trim();
    if (!/^\d{1,3}$/.test(n)) return setError("Type how many reviews you read, as a whole number.");
    const p = praise.map((s) => s.trim()).filter(Boolean);
    const cpl = complaints.map((s) => s.trim()).filter(Boolean);
    if (!p.length && !cpl.length) return setError("Write at least one line, or leave this section out.");
    if (Number(n) > PROTOCOL.maxReviewsRead) return setError(`Enter how many reviews you read in full, up to ${PROTOCOL.maxReviewsRead}.`);
    if ([...p, ...cpl].some(hasFigure)) return setError("Describe each theme in words, with no numbers. The report prints every figure from the evidence itself.");
    const ev = observed(true, operator, url, new Date().toISOString(), PROTOCOL.googleSource).evidence;
    setB((x) => void (x.themes = { reviewsRead: Number(n), praise: p, complaints: cpl, evidence: ev }));
    setError("");
  };

  return (
    <section className="mt-4 border-t border-line pt-4">
      <h4 className="text-[1rem] font-semibold text-ink">
        What the reviews say <span className="font-normal text-ink-faint">(optional)</span>
      </h4>
      <p className="mt-1 text-[0.8125rem] text-ink-soft">
        Your own words, a few words each. Do not quote reviews and do not name reviewers or staff. Themes are reported only if you read at least {PROTOCOL.minReviewsForThemes} reviews.
      </p>
      <div className="mt-3 grid gap-3">
        <Field label="Reviews you read" htmlFor={`${b.id}-th-read`}>
          <Input id={`${b.id}-th-read`} inputMode="numeric" autoComplete="off" className="max-w-[10rem]" value={read} onChange={(e) => setRead(e.target.value)} />
        </Field>
        <fieldset className="grid gap-2">
          <legend className="ws-label">What customers praise</legend>
          {praise.map((v, i) => (
            <Input key={i} aria-label={`Praise ${i + 1}`} autoComplete="off" maxLength={140} value={v} onChange={(e) => setPraise(praise.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="ws-label">What customers complain about</legend>
          {complaints.map((v, i) => (
            <Input key={i} aria-label={`Complaint ${i + 1}`} autoComplete="off" maxLength={140} value={v} onChange={(e) => setComplaints(complaints.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </fieldset>
        {error ? (
          <p role="alert" className="text-[0.8125rem] text-signal-ink">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <WsButton variant="primary" className="ws-tap" disabled={!operator || !url} onClick={save}>
            Save themes
          </WsButton>
          {saved ? (
            <>
              <span className="text-[0.8125rem] text-ink-faint">Saved {fmtWhen(t.evidence?.observedAt)}</span>
              <WsButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setB((x) => void (x.themes = { reviewsRead: 0, praise: [], complaints: [], evidence: null }));
                  setRead("");
                  setPraise(["", "", ""]);
                  setComplaints(["", "", ""]);
                }}
              >
                Clear
              </WsButton>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
