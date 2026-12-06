import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { T } from "@/components/Lang";

export default function NotFound() {
  return (
    <section className="flex flex-col items-start gap-6">
      <h1><T>Page not found</T></h1>
      <EmptyState title="Nothing here" body="Go back to your circles." />
      <Link href="/" className="btn btn-secondary">
        <T>My circles</T>
      </Link>
    </section>
  );
}
