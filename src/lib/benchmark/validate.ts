import { AGE_BANDS, GOOGLE_KEYS, LISTING_KEYS, type BenchmarkCase } from "./types";

/**
 * Shape check for a benchmark case arriving from outside the engine: a file
 * the operator imports, or the body posted to the PDF route. It checks types
 * and sizes only; whether the case is complete is the job of `readiness`.
 * It never fills in a missing value.
 */

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const MAX_TEXT = 2000;
const MAX_BUSINESSES = 12;
const METHODS = ["operator_observed", "public_register", "owner_supplied", "third_party_page"];
const CHANNELS = ["website", "phone", "sms", "email", "in_person", "test"];
const AGE_KEYS: string[] = AGE_BANDS.map((b) => b.key);
/** No figure this system records is anywhere near this size. Keeps a tampered file from asking for huge allocations. */
const MAX_NUMBER = 10_000_000;
const AGE_METRICS = new Set<string>(["newestReviewAge", "tenthReviewAge"]);

class Invalid extends Error {}

function str(o: Obj, k: string, where: string, optional = false): void {
  const v = o[k];
  if (v === undefined && optional) return;
  if (typeof v !== "string") throw new Invalid(`${where}.${k} must be text`);
  if (v.length > MAX_TEXT) throw new Invalid(`${where}.${k} is too long`);
}

function date(o: Obj, k: string, where: string, optional = false): void {
  if (o[k] === undefined && optional) return;
  str(o, k, where);
  if (Number.isNaN(new Date(o[k] as string).getTime())) throw new Invalid(`${where}.${k} is not a date`);
}

function onlyKeys(o: Obj, allowed: readonly string[], where: string): void {
  const extra = Object.keys(o).filter((k) => !allowed.includes(k));
  if (extra.length) throw new Invalid(`${where} has an item this system does not record`);
}

function evidence(x: unknown, where: string) {
  if (x === null) return;
  if (!isObj(x)) throw new Invalid(`${where} must be an object or null`);
  for (const k of ["source", "url", "observedAt", "observer"]) str(x, k, where);
  str(x, "note", where, true);
  if (!METHODS.includes(x.method as string)) throw new Invalid(`${where}.method is not recognised`);
  if (Number.isNaN(new Date(x.observedAt as string).getTime())) throw new Invalid(`${where}.observedAt is not a date`);
}

function metric(x: unknown, kind: "number" | "age" | "boolean", where: string) {
  if (!isObj(x)) throw new Invalid(`${where} must be an object`);
  const v = x.value;
  if (v !== null) {
    if (kind === "number" && (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > MAX_NUMBER)) throw new Invalid(`${where}.value must be a number or null`);
    if (kind === "age" && (typeof v !== "string" || !AGE_KEYS.includes(v))) throw new Invalid(`${where}.value must be an age band or null`);
    if (kind === "boolean" && typeof v !== "boolean") throw new Invalid(`${where}.value must be yes/no or null`);
  }
  evidence(x.evidence, `${where}.evidence`);
  str(x, "unavailableReason", where, true);
}

function strArray(x: unknown, where: string, max = 20) {
  if (!Array.isArray(x) || x.length > max || x.some((s) => typeof s !== "string" || s.length > MAX_TEXT)) throw new Invalid(`${where} must be a short list of text`);
}

function business(x: unknown, where: string) {
  if (!isObj(x)) throw new Invalid(`${where} must be an object`);
  for (const k of ["id", "name", "suburb", "listingUrl"]) str(x, k, where);
  str(x, "placeId", where, true);
  if (x.role !== "subject" && x.role !== "competitor") throw new Invalid(`${where}.role must be subject or competitor`);
  const id = x.identity;
  if (!isObj(id) || typeof id.confirmed !== "boolean") throw new Invalid(`${where}.identity is missing`);
  strArray(id.basis, `${where}.identity.basis`);
  str(id, "confirmedBy", `${where}.identity`, true);
  str(id, "confirmedAt", `${where}.identity`, true);
  str(id, "note", `${where}.identity`, true);
  if (x.selection !== undefined) {
    if (!isObj(x.selection) || typeof x.selection.position !== "number" || !Number.isFinite(x.selection.position) || typeof x.selection.reason !== "string" || x.selection.reason.length > MAX_TEXT) throw new Invalid(`${where}.selection is malformed`);
  }
  if (!isObj(x.google)) throw new Invalid(`${where}.google is missing`);
  onlyKeys(x.google, GOOGLE_KEYS, `${where}.google`);
  for (const k of GOOGLE_KEYS) metric(x.google[k], AGE_METRICS.has(k) ? "age" : "number", `${where}.google.${k}`);
  if (x.listing !== undefined) {
    if (!isObj(x.listing)) throw new Invalid(`${where}.listing is malformed`);
    onlyKeys(x.listing, LISTING_KEYS, `${where}.listing`);
    for (const k of LISTING_KEYS) metric(x.listing[k], "boolean", `${where}.listing.${k}`);
  }
  if (x.otherPlatforms !== undefined) {
    if (!Array.isArray(x.otherPlatforms) || x.otherPlatforms.length > 6) throw new Invalid(`${where}.otherPlatforms is malformed`);
    x.otherPlatforms.forEach((o, i) => {
      if (!isObj(o)) throw new Invalid(`${where}.otherPlatforms.${i} is malformed`);
      str(o, "platform", `${where}.otherPlatforms.${i}`);
      metric(o.rating, "number", `${where}.otherPlatforms.${i}.rating`);
      metric(o.reviewCount, "number", `${where}.otherPlatforms.${i}.reviewCount`);
    });
  }
  if (x.themes !== undefined) {
    const t = x.themes;
    if (!isObj(t) || typeof t.reviewsRead !== "number" || !Number.isInteger(t.reviewsRead) || t.reviewsRead < 0 || t.reviewsRead > 1000) throw new Invalid(`${where}.themes is malformed`);
    strArray(t.praise, `${where}.themes.praise`, 6);
    strArray(t.complaints, `${where}.themes.complaints`, 6);
    evidence(t.evidence, `${where}.themes.evidence`);
  }
}

export type ParseResult = { ok: true; value: BenchmarkCase } | { ok: false; error: string };

export function parseBenchmarkCase(x: unknown): ParseResult {
  try {
    if (!isObj(x)) throw new Invalid("not a benchmark case");
    if (x.schema !== 1) throw new Invalid("schema must be 1");
    for (const k of ["id", "operator", "searchQuery"]) str(x, k, "case");
    date(x, "createdAt", "case");
    date(x, "updatedAt", "case");
    date(x, "searchObservedAt", "case", true);
    str(x, "operatorNote", "case", true);
    date(x, "issuedAt", "case", true);
    const r = x.request;
    if (!isObj(r)) throw new Invalid("case.request is missing");
    for (const k of ["businessName", "suburb", "industry"]) str(r, k, "request");
    date(r, "receivedAt", "request");
    for (const k of ["contactName", "contact", "listingLink", "note"]) str(r, k, "request", true);
    if (!CHANNELS.includes(r.channel as string)) throw new Invalid("request.channel is not recognised");
    if (!Array.isArray(x.businesses) || x.businesses.length > MAX_BUSINESSES) throw new Invalid(`case.businesses must be a list of up to ${MAX_BUSINESSES}`);
    x.businesses.forEach((b, i) => business(b, `businesses.${i}`));
    const ids = (x.businesses as Obj[]).map((b) => b.id);
    if (new Set(ids).size !== ids.length) throw new Invalid("two businesses share an id");
    strArray(x.acknowledged, "case.acknowledged", 200);
    if (x.status !== "draft" && x.status !== "issued") throw new Invalid("case.status must be draft or issued");
    if (x.illustrative !== undefined && typeof x.illustrative !== "boolean") throw new Invalid("case.illustrative must be true or false");
    if (x.minutesSpent !== undefined && (typeof x.minutesSpent !== "number" || !Number.isFinite(x.minutesSpent) || x.minutesSpent < 0 || x.minutesSpent > 100_000)) throw new Invalid("case.minutesSpent must be a positive number");
    return { ok: true, value: x as unknown as BenchmarkCase };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.message };
    return { ok: false, error: "not a benchmark case" };
  }
}
