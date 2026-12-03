// An empty region: what belongs here, in one line, and nothing more.
export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-card bg-paper-2 px-6 py-10">
      <h2>{title}</h2>
      <p className="mt-2 text-muted">{body}</p>
    </div>
  );
}
