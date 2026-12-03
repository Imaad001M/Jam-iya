import { Suspense } from "react";
import { JoinCheck } from "@/components/JoinCheck";
import { NewCircleForm } from "@/components/NewCircleForm";

export default function JoinPage() {
  return (
    <div className="flex flex-col gap-16">
      <section className="flex flex-col gap-6" aria-labelledby="check-heading">
        <div className="flex flex-col gap-2">
          <h1 id="check-heading">Join a circle</h1>
          <p className="text-muted">
            Every member passes an entry check before joining: credit score, verified salary and the 40%
            affordability cap.
          </p>
        </div>
        {/* The selection is read from the URL, so it renders inside Suspense. */}
        <Suspense fallback={<div className="skeleton h-24 w-full" aria-busy="true" aria-label="Loading entry check" />}>
          <JoinCheck />
        </Suspense>
      </section>

      <section className="flex flex-col gap-6 border-t border-rule pt-10" aria-labelledby="new-heading">
        <h2 id="new-heading">Start a new circle</h2>
        <NewCircleForm />
      </section>
    </div>
  );
}
