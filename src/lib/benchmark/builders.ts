import { PROTOCOL } from "./protocol";
import { emptyGoogle, emptyMetric, type BenchmarkCase, type BenchmarkRequest, type BusinessRecord, type Evidence, type Metric } from "./types";

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Record a value a person has just read on a public source. */
export function observed<T>(value: T, by: string, url: string, at: string, source: string = PROTOCOL.googleSource, note?: string): Metric<T> {
  const evidence: Evidence = { source, url, observedAt: at, observer: by, method: "operator_observed", ...(note ? { note } : {}) };
  return { value, evidence };
}

/** Record that something was looked for and is not there. */
export function unavailable<T>(reason: string): Metric<T> {
  return { value: null, evidence: null, unavailableReason: reason };
}

export function newBusiness(role: BusinessRecord["role"], name = "", suburb = ""): BusinessRecord {
  return {
    id: newId(role === "subject" ? "s" : "c"),
    role,
    name,
    suburb,
    listingUrl: "",
    identity: { confirmed: false, basis: [] },
    google: emptyGoogle(),
    ...(role === "subject" ? { listing: { websiteLinked: emptyMetric(), hoursShown: emptyMetric(), claimed: emptyMetric() }, otherPlatforms: [], themes: { reviewsRead: 0, praise: [], complaints: [], evidence: null } } : {}),
  };
}

export function newCase(request: BenchmarkRequest, operator: string, nowIso: string): BenchmarkCase {
  const trade = request.industry.trim().toLowerCase();
  return {
    schema: 1,
    id: `RB-${nowIso.slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    createdAt: nowIso,
    updatedAt: nowIso,
    request,
    operator,
    searchQuery: `${trade} ${request.suburb}`.trim(),
    businesses: [newBusiness("subject", request.businessName, request.suburb)],
    acknowledged: [],
    status: "draft",
  };
}
