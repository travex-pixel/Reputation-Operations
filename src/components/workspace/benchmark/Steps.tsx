"use client";

import { useState } from "react";
import { newBusiness } from "@/lib/benchmark/builders";
import { PROTOCOL, googleSearchUrl } from "@/lib/benchmark/protocol";
import type { BenchmarkCase, BenchmarkRequest, BusinessRecord } from "@/lib/benchmark/types";
import { Card, Chip, Field, Input, Select, WsButton } from "../ui";
import { OpenLink, competitorsOf, fmtWhen, subjectOf, type StepKey, type Update } from "./shared";

const CHANNELS: { value: BenchmarkRequest["channel"]; label: string }[] = [
  { value: "website", label: "Website form" },
  { value: "phone", label: "Phone call" },
  { value: "sms", label: "Text message" },
  { value: "email", label: "Email" },
  { value: "in_person", label: "In person" },
  { value: "test", label: "Test or practice" },
];

/* ------------------------------------------------------------------ */
/* 1. Request                                                          */
/* ------------------------------------------------------------------ */

export function RequestStep({ c, update }: { c: BenchmarkCase; update: Update }) {
  const setReq = <K extends keyof BenchmarkRequest>(k: K, v: BenchmarkRequest[K]) =>
    update((d) => {
      d.request[k] = v;
      const s = subjectOf(d);
      // Until the listing is confirmed, the subject follows what the requester gave you.
      if (s && !s.identity.confirmed) {
        if (k === "businessName") s.name = v as string;
        if (k === "suburb") s.suburb = v as string;
      }
    });

  return (
    <Card className="grid gap-4 p-4 sm:p-5">
      <Field label="Business name" htmlFor="rq-name" hint="As the requester gave it. You will check it against the listing next.">
        <Input id="rq-name" autoComplete="off" value={c.request.businessName} onChange={(e) => setReq("businessName", e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Suburb or area" htmlFor="rq-suburb">
          <Input id="rq-suburb" autoComplete="off" value={c.request.suburb} onChange={(e) => setReq("suburb", e.target.value)} />
        </Field>
        <Field label="Trade" htmlFor="rq-industry" hint="One word works best, for example plumber or electrician.">
          <Input id="rq-industry" autoComplete="off" value={c.request.industry} onChange={(e) => setReq("industry", e.target.value)} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Who asked (optional)" htmlFor="rq-contact-name">
          <Input id="rq-contact-name" autoComplete="off" value={c.request.contactName ?? ""} onChange={(e) => setReq("contactName", e.target.value)} />
        </Field>
        <Field label="How to reach them (optional)" htmlFor="rq-contact" hint="Email or mobile. Never printed in the report.">
          <Input id="rq-contact" autoComplete="off" value={c.request.contact ?? ""} onChange={(e) => setReq("contact", e.target.value)} />
        </Field>
      </div>
      <Field label="How they asked" htmlFor="rq-channel">
        <Select id="rq-channel" value={c.request.channel} onChange={(e) => setReq("channel", e.target.value as BenchmarkRequest["channel"])}>
          {CHANNELS.map((ch) => (
            <option key={ch.value} value={ch.value}>
              {ch.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Your name" htmlFor="rq-operator" hint="Printed as “Verified by” and stamped on every figure you record.">
        <Input id="rq-operator" autoComplete="name" value={c.operator} onChange={(e) => update((d) => void (d.operator = e.target.value))} />
      </Field>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Identify                                                         */
/* ------------------------------------------------------------------ */

const BASIS = [
  { key: "name matches the listing", label: "The name matches" },
  { key: "suburb or service area matches", label: "The suburb or service area matches" },
  { key: "phone or website matches the business's own site", label: "The phone number or website matches the business’s own site" },
];

export function IdentifyStep({ c, update, go }: { c: BenchmarkCase; update: Update; go: (k: StepKey) => void }) {
  const s = subjectOf(c);
  if (!s) return <p className="text-ink-soft">This case has no subject business. Delete it and start again.</p>;
  const setS = (mutate: (b: BusinessRecord) => void) =>
    update((d) => {
      const b = subjectOf(d);
      if (b) mutate(b);
    });
  const q = `${c.request.businessName} ${c.request.suburb}`.trim();
  const ticked = (k: string) => s.identity.basis.includes(k);
  const missing = [
    !c.operator.trim() ? "your name (Request step)" : "",
    !s.listingUrl.trim() ? "the listing link" : "",
    BASIS.some((b) => !ticked(b.key)) ? "all three ticks" : "",
  ].filter(Boolean);

  return (
    <Card className="grid gap-5 p-4 sm:p-5">
      <div>
        <p className="mb-3 text-[0.9375rem] text-ink-soft">Search Google Maps for the business, open its listing, and copy the link (Share, then Copy link).</p>
        {q ? <OpenLink href={googleSearchUrl(q)} primary>Search Google for {q}</OpenLink> : <p className="text-[0.9375rem] text-signal-ink">Enter the business name and suburb on the Request step first.</p>}
      </div>
      <Field label="Listing link" htmlFor="id-url" hint="Paste the Google Maps link of the listing you are reading. Changing it clears the confirmation.">
        <Input
          id="id-url"
          type="url"
          inputMode="url"
          autoComplete="off"
          value={s.listingUrl}
          onChange={(e) =>
            setS((b) => {
              b.listingUrl = e.target.value.trim();
              if (b.identity.confirmed) b.identity = { confirmed: false, basis: b.identity.basis };
            })
          }
        />
      </Field>
      <Field label="Name as shown on the listing" htmlFor="id-name" hint="This is the name printed in the report.">
        <Input id="id-name" autoComplete="off" value={s.name} onChange={(e) => setS((b) => void (b.name = e.target.value))} />
      </Field>
      <Field label="Suburb as shown on the listing" htmlFor="id-suburb">
        <Input id="id-suburb" autoComplete="off" value={s.suburb} onChange={(e) => setS((b) => void (b.suburb = e.target.value))} />
      </Field>

      <fieldset className="grid gap-2">
        <legend className="ws-label">What you checked</legend>
        {BASIS.map((b) => (
          <label key={b.key} className="ws-check">
            <input
              type="checkbox"
              checked={ticked(b.key)}
              disabled={s.identity.confirmed}
              onChange={(e) =>
                setS((x) => {
                  const set = new Set(x.identity.basis);
                  if (e.target.checked) set.add(b.key);
                  else set.delete(b.key);
                  x.identity.basis = BASIS.map((y) => y.key).filter((k) => set.has(k));
                })
              }
            />
            <span>{b.label}</span>
          </label>
        ))}
      </fieldset>

      {s.identity.confirmed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-sm bg-[#e6efe9] px-4 py-3 text-[0.9375rem] text-green-mid">
          <span>
            Confirmed by {s.identity.confirmedBy} on {fmtWhen(s.identity.confirmedAt)}.
          </span>
          <WsButton size="sm" variant="ghost" onClick={() => setS((b) => void (b.identity = { confirmed: false, basis: b.identity.basis }))}>
            Undo
          </WsButton>
        </div>
      ) : (
        <div>
          <WsButton
            variant="primary"
            className="ws-tap w-full sm:w-auto"
            disabled={missing.length > 0}
            onClick={() =>
              setS((b) => {
                b.identity = { ...b.identity, confirmed: true, confirmedBy: c.operator.trim(), confirmedAt: new Date().toISOString() };
              })
            }
          >
            Confirm this is the right business
          </WsButton>
          {missing.length ? <p className="ws-hint">Still needed: {missing.join(", ")}.</p> : null}
        </div>
      )}

      <Field label="Place ID (optional)" htmlFor="id-pid" hint="Only if you already have it. Text only; nothing is looked up.">
        <Input id="id-pid" autoComplete="off" value={s.placeId ?? ""} onChange={(e) => setS((b) => void (b.placeId = e.target.value.trim() || undefined))} />
      </Field>
      {!c.operator.trim() ? (
        <WsButton variant="ghost" className="justify-self-start" onClick={() => go("request")}>
          Add your name on the Request step
        </WsButton>
      ) : null}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Competitors                                                      */
/* ------------------------------------------------------------------ */

const COMP_BASIS = "same trade and area, a trading business, not an ad or a directory";

export function CompetitorsStep({ c, update }: { c: BenchmarkCase; update: Update }) {
  const comps = competitorsOf(c);
  const suggestion = `${c.request.industry} ${c.request.suburb}`.trim().toLowerCase();
  const setComp = (id: string, mutate: (b: BusinessRecord) => void) =>
    update((d) => {
      const b = d.businesses.find((x) => x.id === id);
      if (b) mutate(b);
    });
  const confirmed = comps.filter((b) => b.identity.confirmed).length;
  // Confirmed competitors fold to a summary so the list stays short on a phone.
  const [open, setOpen] = useState<string[]>([]);
  const toggle = (id: string, on: boolean) => setOpen((o) => (on ? [...o, id] : o.filter((x) => x !== id)));
  const removeComp = (b: BusinessRecord) => {
    const hasFigures = Object.values(b.google).some((m) => m.value !== null);
    if (hasFigures && !window.confirm(`Remove ${b.name || "this competitor"} and the figures recorded for it?`)) return;
    update((d) => void (d.businesses = d.businesses.filter((x) => x.id !== b.id)));
  };

  return (
    <div className="grid gap-4">
      <Card className="grid gap-4 p-4 sm:p-5">
        <Field label="The search you used" htmlFor="cp-query" hint="Recorded in the report so the comparison can be repeated.">
          <Input id="cp-query" autoComplete="off" value={c.searchQuery} onChange={(e) => update((d) => void (d.searchQuery = e.target.value))} />
        </Field>
        {!c.searchQuery.trim() && suggestion ? (
          <WsButton className="ws-tap justify-self-start" onClick={() => update((d) => void (d.searchQuery = suggestion))}>
            Use “{suggestion}”
          </WsButton>
        ) : null}
        {c.searchQuery.trim() ? (
          <div onClickCapture={() => update((d) => void (d.searchObservedAt = new Date().toISOString()))}>
            <OpenLink href={googleSearchUrl(c.searchQuery.trim())} primary>
              Open this search in Google Maps
            </OpenLink>
          </div>
        ) : null}
        <p className="rounded-sm bg-ground-sunken px-4 py-3 text-[0.9375rem] text-ink">
          Take the first {PROTOCOL.minCompetitors} to {PROTOCOL.maxCompetitors} businesses in the same trade that Google shows, leaving out ads, directories and listings with no reviews.
        </p>
      </Card>

      {comps.map((b, i) => {
        const pos = b.selection?.position ?? 0;
        if (b.identity.confirmed && !open.includes(b.id)) {
          return (
            <div key={b.id} className="ws-card grid gap-2 p-4 sm:p-5" data-testid="competitor-summary">
              <div className="flex items-center justify-between gap-3">
                <h3 className="min-w-0 break-words text-[1.0625rem] font-semibold text-ink">
                  {pos > 0 ? <span className="tabular text-ink-soft">#{pos} </span> : null}
                  {b.name}
                </h3>
                <Chip tone="good">Confirmed</Chip>
              </div>
              <p className="text-[0.875rem] text-ink-soft">
                {[b.suburb, b.selection?.reason].filter(Boolean).join(" · ") || "No reason recorded"}
              </p>
              <p className="ws-hint mt-0">
                Confirmed by {b.identity.confirmedBy} on {fmtWhen(b.identity.confirmedAt)}.
              </p>
              <div className="flex flex-wrap gap-2">
                <WsButton size="sm" onClick={() => toggle(b.id, true)}>
                  Edit
                </WsButton>
                <WsButton variant="danger" size="sm" onClick={() => removeComp(b)}>
                  Remove
                </WsButton>
              </div>
            </div>
          );
        }
        return (
          <Card key={b.id} className="grid gap-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[1.0625rem] font-semibold text-ink">Competitor {i + 1}</h3>
              {b.identity.confirmed ? <Chip tone="good">Confirmed</Chip> : <Chip tone="warn">Not confirmed</Chip>}
            </div>
            <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
              <Field label="Position shown" htmlFor={`cp-pos-${b.id}`} hint="1 is the first result.">
                <Input
                  id={`cp-pos-${b.id}`}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  value={pos > 0 ? String(pos) : ""}
                  onChange={(e) => {
                    const n = e.target.value.replace(/\D/g, "");
                    setComp(b.id, (x) => {
                      // 0 means "not entered"; positions start at 1.
                      x.selection = { position: n ? Math.min(99, Number(n)) : 0, reason: x.selection?.reason ?? "" };
                    });
                  }}
                />
              </Field>
              <Field label="Name as shown" htmlFor={`cp-name-${b.id}`}>
                <Input id={`cp-name-${b.id}`} autoComplete="off" value={b.name} onChange={(e) => setComp(b.id, (x) => void (x.name = e.target.value))} />
              </Field>
            </div>
            <Field label="Suburb" htmlFor={`cp-sub-${b.id}`}>
              <Input id={`cp-sub-${b.id}`} autoComplete="off" value={b.suburb} onChange={(e) => setComp(b.id, (x) => void (x.suburb = e.target.value))} />
            </Field>
            <Field label="Listing link" htmlFor={`cp-url-${b.id}`} hint="Changing it clears the confirmation.">
              <Input
                id={`cp-url-${b.id}`}
                type="url"
                inputMode="url"
                autoComplete="off"
                value={b.listingUrl}
                onChange={(e) =>
                  setComp(b.id, (x) => {
                    x.listingUrl = e.target.value.trim();
                    if (x.identity.confirmed) x.identity = { confirmed: false, basis: [] };
                  })
                }
              />
            </Field>
            <Field label="Why it is comparable" htmlFor={`cp-why-${b.id}`} hint="One line, for example “2nd in the search, same suburb”.">
              <Input
                id={`cp-why-${b.id}`}
                autoComplete="off"
                value={b.selection?.reason ?? ""}
                onChange={(e) => setComp(b.id, (x) => void (x.selection = { position: x.selection?.position ?? 0, reason: e.target.value }))}
              />
            </Field>
            <label className="ws-check">
              <input
                type="checkbox"
                checked={b.identity.confirmed}
                disabled={!b.identity.confirmed && (!b.name.trim() || !b.listingUrl.trim() || !c.operator.trim())}
                onChange={(e) =>
                  setComp(b.id, (x) => {
                    x.identity = e.target.checked
                      ? { confirmed: true, confirmedBy: c.operator.trim(), confirmedAt: new Date().toISOString(), basis: [COMP_BASIS] }
                      : { confirmed: false, basis: [] };
                  })
                }
              />
              <span>I opened this listing: it is a trading business in the same trade and area, not an ad or a directory.</span>
            </label>
            {b.identity.confirmed ? (
              <p className="ws-hint -mt-2">
                Confirmed by {b.identity.confirmedBy} on {fmtWhen(b.identity.confirmedAt)}.
              </p>
            ) : !b.name.trim() || !b.listingUrl.trim() ? (
              <p className="ws-hint -mt-2">Add the name and listing link before confirming.</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {b.identity.confirmed ? (
                <WsButton size="sm" onClick={() => toggle(b.id, false)}>
                  Done
                </WsButton>
              ) : null}
              <WsButton variant="danger" size="sm" onClick={() => removeComp(b)}>
                Remove
              </WsButton>
            </div>
          </Card>
        );
      })}

      <div className="grid gap-2">
        <WsButton className="ws-tap w-full sm:w-auto sm:justify-self-start" disabled={comps.length >= PROTOCOL.maxCompetitors} onClick={() => update((d) => void d.businesses.push(newBusiness("competitor")))}>
          Add competitor
        </WsButton>
        <p className="ws-hint">
          {comps.length} added, {confirmed} confirmed. At least {PROTOCOL.minCompetitors} are needed; up to {PROTOCOL.maxCompetitors}.
        </p>
      </div>
    </div>
  );
}
