import { Suspense } from "react";
import { ThankYou } from "@/components/ThankYou";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Thank you" };

// The end of a circle gets its own page. The id is request data, read inside Suspense.
export default function ThankYouPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading" />}>
      <FromParams params={params} />
    </Suspense>
  );
}

async function FromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ThankYou circleId={id} />;
}
