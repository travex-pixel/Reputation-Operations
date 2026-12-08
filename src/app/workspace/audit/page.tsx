import Link from "next/link";
import { Suspense } from "react";
import { AuditGenerator } from "@/components/workspace/AuditGenerator";

export const metadata = { title: "Audit generator" };

export default function AuditPage() {
  return (
    <>
      <p role="note" className="ws-no-print mb-5 rounded-sm border border-[#f3d9a8] bg-[#fdf1dc] px-4 py-3 text-[0.9375rem] text-stamp-ink">
        Superseded by Benchmarks. Figures here are not verified.{" "}
        <Link href="/workspace/benchmarks" className="font-semibold underline underline-offset-4">
          Go to Benchmarks
        </Link>
      </p>
      <Suspense fallback={<div aria-busy="true" className="h-64 animate-pulse rounded-md bg-ground-sunken" />}>
        <AuditGenerator />
      </Suspense>
    </>
  );
}
