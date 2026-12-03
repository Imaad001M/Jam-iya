import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function NotFound() {
  return (
    <section className="flex flex-col items-start gap-6">
      <h1>Page not found</h1>
      <EmptyState title="Nothing at this address" body="The demo has three screens: the bank dashboard, the circles and the join check." />
      <Link href="/" className="btn btn-secondary">
        Bank dashboard
      </Link>
    </section>
  );
}
