import { EmptyState } from "@/components/EmptyState";

export default function CirclesPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1>Circles</h1>
      <EmptyState
        title="No circles yet"
        body="Each circle shows who has paid this month, who receives the pot and when."
      />
    </section>
  );
}
