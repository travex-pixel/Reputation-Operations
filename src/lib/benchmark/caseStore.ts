"use client";

import { useSyncExternalStore } from "react";
import type { BenchmarkCase } from "./types";
import { parseBenchmarkCase } from "./validate";

/**
 * Benchmark cases, kept in this browser only under their own key. Separate
 * from the workspace store so its schema is untouched. One case can be
 * exported as a JSON file and imported again on another device.
 */

const KEY = "reputrail.benchmarks.v1";

interface Doc {
  version: 1;
  cases: BenchmarkCase[];
  /** Name of the last operator, offered on the next new case. */
  lastOperator: string;
}

const EMPTY: Doc = { version: 1, cases: [], lastOperator: "" };

let state: Doc | null = null;
const listeners = new Set<() => void>();

function read(): Doc {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as Partial<Doc>;
    const cases = Array.isArray(parsed.cases) ? parsed.cases.filter((c) => parseBenchmarkCase(c).ok) : [];
    return { version: 1, cases, lastOperator: typeof parsed.lastOperator === "string" ? parsed.lastOperator : "" };
  } catch {
    return { ...EMPTY };
  }
}

function load(): Doc {
  if (state === null) state = typeof window === "undefined" ? EMPTY : read();
  return state;
}

/** Returns false when the browser refused to store the change (storage full or blocked). */
function write(next: Doc): boolean {
  state = next;
  let stored = true;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The in-memory copy still works for this session, but it will not survive a reload.
    stored = false;
  }
  for (const l of listeners) l();
  return stored;
}

/** A case file is a few kilobytes. Anything far larger is not one. */
export const MAX_CASE_FILE_BYTES = 256 * 1024;

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = read();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** All cases, most recently updated first. Empty on the server. */
export function useBenchmarkCases(): BenchmarkCase[] {
  return useSyncExternalStore(subscribe, () => load().cases, () => EMPTY.cases);
}

export function useBenchmarkCase(id: string): BenchmarkCase | undefined {
  const cases = useBenchmarkCases();
  return cases.find((c) => c.id === id);
}

/** True once the browser copy has been read. */
export function useBenchmarksHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return true;
    },
    () => false,
  );
}

export function useLastOperator(): string {
  return useSyncExternalStore(subscribe, () => load().lastOperator, () => "");
}

export const caseStore = {
  list(): BenchmarkCase[] {
    return load().cases;
  },
  get(id: string): BenchmarkCase | undefined {
    return load().cases.find((c) => c.id === id);
  },
  /** Insert or replace, stamping updatedAt. */
  save(c: BenchmarkCase): BenchmarkCase {
    const doc = load();
    const next = { ...c, updatedAt: new Date().toISOString() };
    const rest = doc.cases.filter((x) => x.id !== c.id);
    const lastOperator = next.operator.trim() || doc.lastOperator;
    write({ ...doc, lastOperator, cases: [next, ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) });
    return next;
  },
  delete(id: string) {
    const doc = load();
    write({ ...doc, cases: doc.cases.filter((c) => c.id !== id) });
  },
  exportJson(c: BenchmarkCase): string {
    return JSON.stringify(c, null, 2);
  },
  /** Validate and store a case from JSON text. Replaces a case with the same id. */
  importJson(text: string): { ok: true; case: BenchmarkCase; replaced: boolean } | { ok: false; error: string } {
    if (text.length > MAX_CASE_FILE_BYTES) return { ok: false, error: "That file is too large to be a benchmark case." };
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, error: "That file is not valid JSON." };
    }
    const res = parseBenchmarkCase(parsed);
    if (!res.ok) return { ok: false, error: `That file is not a benchmark case (${res.error}).` };
    const doc = load();
    const replaced = doc.cases.some((c) => c.id === res.value.id);
    // Keep the file's own updatedAt so an import is a faithful copy.
    const stored = write({ ...doc, cases: [res.value, ...doc.cases.filter((c) => c.id !== res.value.id)] });
    if (!stored) return { ok: false, error: "This browser could not store the case (storage is full or blocked). Export your other cases and free some space." };
    return { ok: true, case: res.value, replaced };
  },
};

/** Trigger a browser download of one case as a JSON file. */
export function downloadCaseFile(c: BenchmarkCase) {
  const blob = new Blob([caseStore.exportJson(c)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${c.id}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
