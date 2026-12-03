import { EmptyState } from "@/components/EmptyState";

export default function DashboardPage() {
  return (
    <section className="flex flex-col gap-6">
      <h1>Bank dashboard</h1>
      <EmptyState
        title="No circles yet"
        body="Deposits held in escrow, circles at risk and bridge advance revenue show here once circles are running."
      />
    </section>
  );
}
