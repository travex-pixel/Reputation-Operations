"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { requestBenchmark } from "@/app/audit/actions";
import { FIELD_MAX, fieldNames, validateRequest, type FieldName, type RequestFormState } from "@/app/audit/fields";
import { site } from "@/lib/site";

const initial: RequestFormState = { status: "idle" };

const trades = ["Plumbing", "Electrical", "Air conditioning", "Building and renovation", "Roofing", "Landscaping", "Painting", "Pest control", "Cleaning", "Property management"];

function requestText(v: Partial<Record<FieldName, string>>) {
  return [`Business: ${v.business ?? ""}`, `Suburb or area: ${v.suburb ?? ""}`, `Trade: ${v.trade ?? ""}`, `Email or mobile: ${v.contact ?? ""}`].join("\n");
}
function mailto(v: Partial<Record<FieldName, string>>) {
  return `mailto:${site.email}?subject=${encodeURIComponent("Reputation Benchmark request")}&body=${encodeURIComponent(requestText(v))}`;
}

const labelCls = "block text-small font-medium text-ink";
const inputCls =
  "mt-2 block h-12 w-full rounded-sm border border-line-strong bg-ground px-3.5 text-body text-ink placeholder:text-ink-faint transition-[border-color,box-shadow] duration-150 hover:border-ink-faint focus:border-accent focus:shadow-[0_0_0_3px_rgb(49_91_73_/_0.14)] aria-[invalid=true]:border-signal aria-[invalid=true]:focus-visible:outline-signal";
const errorCls = "mt-2 text-[0.8125rem] font-medium leading-relaxed text-signal-ink";
const panelCls = "rounded-md border rule bg-ground p-6 shadow-lift md:p-8";

/**
 * The one intake form. `live` is false until a delivery destination is configured;
 * then the form is labelled as a demonstration and hands the details to the visitor's
 * own email app instead of pretending to send them.
 */
export function RequestForm({ live }: { live: boolean }) {
  const [serverState, action, pending] = useActionState(requestBenchmark, initial);
  /** Demonstration mode is handled here in the browser: the details never leave the device until the visitor sends the email. */
  const [localState, setLocalState] = useState<RequestFormState | null>(null);
  const state = localState ?? serverState;
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (state.status === "success" || state.status === "demo") {
      doneRef.current?.focus();
      return;
    }
    if (state.status !== "error" || !state.errors || !formRef.current) return;
    const first = fieldNames.find((n) => state.errors?.[n]);
    if (first) formRef.current.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }, [state]);

  if (state.status === "success") {
    return (
      <div role="status" className={panelCls}>
        <h3 ref={doneRef} tabIndex={-1} className="text-title text-ink outline-none">
          Thanks. We’ve got it.
        </h3>
        <p className="mt-5 max-w-[30rem] text-body text-ink-soft">
          A person will reply within one working day to confirm we have the right business and the price. Nothing is charged until you say go ahead.
        </p>
        <p className="mt-4 max-w-[30rem] text-body text-ink-soft">Your Benchmark follows within three working days of that.</p>
      </div>
    );
  }

  if (state.status === "demo") {
    const v = state.values ?? {};
    return (
      <div role="status" className={panelCls}>
        <h3 ref={doneRef} tabIndex={-1} className="text-heading text-ink outline-none">
          One more step: send the email.
        </h3>
        <p className="mt-3 max-w-[30rem] text-body text-ink-soft">
          This form isn’t connected to anything yet, so nothing has been sent, saved or forwarded. Your request reaches us when you send this email.
        </p>
        <pre className="mt-5 whitespace-pre-wrap border-l-2 border-line-strong pl-4 font-sans text-small text-ink">{requestText(v)}</pre>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <a href={mailto(v)} className="inline-flex h-12 items-center justify-center rounded-sm bg-accent px-5 font-medium text-white shadow-lift transition-colors hover:bg-accent-deep">
            Open my email app
          </a>
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(requestText(v));
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Copied" : "Copy the details"}
          </Button>
        </div>
        <p className="mt-4 text-[0.8125rem] text-ink-faint">Goes to {site.email}.</p>
      </div>
    );
  }

  const v = state.values ?? {};
  const e = state.errors ?? {};
  const field = (name: FieldName, label: string, props: React.ComponentPropsWithoutRef<"input">) => (
    <div>
      <label htmlFor={`rq-${name}`} className={labelCls}>
        {label}
      </label>
      <input
        id={`rq-${name}`}
        name={name}
        required
        defaultValue={v[name]}
        aria-invalid={!!e[name]}
        aria-describedby={e[name] ? `rq-${name}-error` : undefined}
        className={inputCls}
        {...props}
      />
      {e[name] ? (
        <p id={`rq-${name}-error`} className={errorCls}>
          {e[name]}
        </p>
      ) : null}
    </div>
  );

  return (
    <form
      ref={formRef}
      action={action}
      noValidate
      className={panelCls}
      onSubmit={(ev) => {
        if (live) return;
        // Not connected: check the fields here and hand over to the visitor's own email. Nothing is posted.
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        const values = Object.fromEntries(fieldNames.map((n) => [n, String(data.get(n) ?? "").replace(/\s+/g, " ").trim().slice(0, FIELD_MAX[n])])) as Record<FieldName, string>;
        if (String(data.get("website_url") ?? "")) {
          setLocalState({ status: "error", message: "We couldn’t take that request from this form. Please email us instead.", values });
          return;
        }
        const errors = validateRequest(values);
        if (Object.keys(errors).length) {
          setLocalState({ status: "error", message: "Check the highlighted fields and try again.", errors, values });
          return;
        }
        setLocalState({ status: "demo", values });
        window.location.href = mailto(values);
      }}
    >
      <div className="grid gap-5">
        {!live ? (
          <p className="border-l-2 border-accent pl-3 text-small text-ink">
            <strong className="font-semibold">Demonstration.</strong> This form isn’t connected yet. It puts your four details into an email for you
            to send. Nothing is saved or forwarded by this page.
          </p>
        ) : null}
        {state.status === "error" && state.message ? (
          <p role="alert" className="rounded-sm border border-signal/40 bg-signal/5 px-4 py-3 text-small font-medium text-ink">
            {state.message}{" "}
            {!state.errors ? (
              <a href={mailto(v)} className="font-medium text-accent underline underline-offset-4">
                Email {site.email}
              </a>
            ) : null}
          </p>
        ) : null}

        {field("business", "Business name", { type: "text", autoComplete: "organization" })}
        <div className="grid gap-5 sm:grid-cols-2">
          {field("suburb", "Suburb or area", { type: "text", autoComplete: "address-level2" })}
          {field("trade", "Trade", { type: "text", list: "rq-trades", autoComplete: "off" })}
        </div>
        <datalist id="rq-trades">
          {trades.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        {field("contact", "Email or mobile", { type: "text", autoComplete: "email", spellCheck: false })}

        {/* Honeypot, hidden from people and assistive tech */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="website_url">Leave this field empty</label>
          <input id="website_url" name="website_url" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <div className="grid gap-4 border-t rule pt-5">
          <Button
            type="submit"
            size="lg"
            aria-disabled={pending}
            onClick={(ev) => {
              if (pending) ev.preventDefault();
            }}
            className="w-full"
          >
            {pending ? "Sending" : live ? "Request your Benchmark" : "Continue in your email app"}
          </Button>
          {!live ? <p className="text-small text-ink-soft">This opens your email with your details filled in. You press send.</p> : null}
          <p className="text-[0.8125rem] leading-relaxed text-ink-faint">
            We use these details only to prepare and send your report. See our{" "}
            <a href="/privacy" className="underline underline-offset-4 hover:text-ink">
              privacy policy
            </a>
            .
          </p>
        </div>
      </div>
    </form>
  );
}
