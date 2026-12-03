import { Suspense } from "react";
import { MemberView } from "@/components/MemberView";

// The route id is request data, so it is read inside Suspense; the skeleton is the prerendered shell.
export default function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<MemberSkeleton />}>
      <MemberFromParams params={params} />
    </Suspense>
  );
}

async function MemberFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MemberView memberId={id} />;
}

function MemberSkeleton() {
  return (
    <section className="flex flex-col gap-10" aria-busy="true" aria-label="Loading member">
      <div className="flex flex-col gap-4">
        <div className="skeleton h-8 w-64" />
        <div className="skeleton h-12 w-full" />
      </div>
      <div className="skeleton h-48 w-full" />
      <div className="skeleton h-64 w-full" />
    </section>
  );
}
