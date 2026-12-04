import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function NotFound() {
  return (
    <section className="flex flex-col items-start gap-6">
      <h1>Page not found</h1>
      <EmptyState title="Nothing here" body="Go back to your circles." />
      <Link href="/" className="btn btn-secondary">
        My circles
      </Link>
    </section>
  );
}
