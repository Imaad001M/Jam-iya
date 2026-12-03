import { Suspense } from "react";
import { CircleTimeline } from "@/components/CircleTimeline";

// The route id is request data, so it is read inside Suspense; the skeleton is the prerendered shell.
export default function CirclePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<TimelineSkeleton />}>
      <CircleFromParams params={params} />
    </Suspense>
  );
}

async function CircleFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CircleTimeline circleId={id} />;
}

/** Loading state in the shape of the timeline: a heading, the facts, the table rows. */
function TimelineSkeleton() {
  return (
    <section className="flex flex-col gap-10" aria-busy="true" aria-label="Loading circle">
      <div className="flex flex-col gap-4">
        <div className="skeleton h-4 w-24" />
        <div className="skeleton h-8 w-72" />
        <div className="skeleton h-12 w-96 max-w-full" />
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-12 w-full" />
        ))}
      </div>
    </section>
  );
}
