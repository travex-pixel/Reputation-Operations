"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { BenchmarkCaseScreen } from "@/components/workspace/benchmark/BenchmarkCaseScreen";

function Inner() {
  const params = useParams<{ id: string }>();
  return <BenchmarkCaseScreen id={params.id} />;
}

export default function BenchmarkCasePage() {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-64 animate-pulse rounded-md bg-ground-sunken" />}>
      <Inner />
    </Suspense>
  );
}
