import { Suspense } from "react";
import { CircleView } from "@/components/CircleView";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Your circle" };

// The route id is request data, so it is read inside Suspense; the skeleton is the prerendered shell.
export default function CirclePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading circle" />}>
      <CircleFromParams params={params} />
    </Suspense>
  );
}

async function CircleFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CircleView circleId={id} />;
}
