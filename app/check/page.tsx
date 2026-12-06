import { Suspense } from "react";
import { CheckPayout } from "@/components/CheckPayout";

// The code comes from the URL (?code=…), which is request data: read inside Suspense.
export default function CheckPage() {
  return (
    <Suspense fallback={<div className="skeleton h-64 w-full" aria-busy="true" />}>
      <CheckPayout />
    </Suspense>
  );
}
