"use client";

// An empty region: what belongs here, in one line, and nothing more.
// Title and body are English; they are shown in the chosen language.
import { useT } from "@/lib/lang";

export function EmptyState({ title, body }: { title: string; body: string }) {
  const { t } = useT();
  return (
    <div className="rounded-card bg-paper-2 px-6 py-10">
      <h2>{t(title)}</h2>
      <p className="mt-2 text-muted">{t(body)}</p>
    </div>
  );
}
