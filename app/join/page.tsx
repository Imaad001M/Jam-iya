import { EmptyState } from "@/components/EmptyState";

export default function JoinPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1>Join a circle</h1>
      <EmptyState
        title="No circles open to join"
        body="Pick a circle and a member to see the entry check: credit score, verified salary and the 40% affordability cap."
      />
    </section>
  );
}
