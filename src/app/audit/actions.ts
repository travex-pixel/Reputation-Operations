"use server";

import { FIELD_MAX, contactType, validateRequest, type FieldName, type RequestFormState } from "./fields";

/** One line of plain text: control characters and line breaks become spaces, so a value cannot add lines of its own. */
function clean(v: FormDataEntryValue | null, max = 500) {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}

export async function requestBenchmark(_prev: RequestFormState, formData: FormData): Promise<RequestFormState> {
  // Honeypot: real users never see or fill this field.
  if (clean(formData.get("website_url"))) {
    // Never a confirmation: if a person's browser filled the hidden field, they must not be told it was sent.
    return { status: "error", message: "We couldn’t take that request from this form. Please email us instead." };
  }

  const values: Record<FieldName, string> = {
    business: clean(formData.get("business"), FIELD_MAX.business),
    suburb: clean(formData.get("suburb"), FIELD_MAX.suburb),
    trade: clean(formData.get("trade"), FIELD_MAX.trade),
    contact: clean(formData.get("contact"), FIELD_MAX.contact),
  };

  const errors = validateRequest(values);

  if (Object.keys(errors).length) {
    return { status: "error", message: "Check the highlighted fields and try again.", errors, values };
  }

  const webhook = process.env.AUDIT_WEBHOOK_URL;
  if (!webhook) {
    // No destination configured. The form handles this case in the browser and never calls this action;
    // this branch is the fallback (for example with scripts off). Nothing is saved or forwarded.
    return { status: "demo", values };
  }

  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source: "reputrail.com.au/request",
        product: "reputation-benchmark",
        receivedAt: new Date().toISOString(),
        ...values,
        contactType: contactType(values.contact),
      }),
      // The details go to the configured address and nowhere else: a redirect is treated as a failure.
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Webhook responded ${res.status}`);
    return { status: "success" };
  } catch (err) {
    console.error("[request] delivery failed", err instanceof Error ? err.message : "unknown error");
    return {
      status: "error",
      message: "Something went wrong sending your request. Please try again, or email us and we’ll sort it out.",
      values,
    };
  }
}
