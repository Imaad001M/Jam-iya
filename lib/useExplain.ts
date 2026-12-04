"use client";

// Shows the template text at once, then swaps in the AI version if
// /api/explain returns one. Results are cached per situation, so moving
// between pages or re-rendering does not ask again.
import { useEffect, useState } from "react";
import { riskInCircle } from "./rules.ts";
import { templateResult, type ExplainResult } from "./explain.ts";
import type { BridgeAdvance, Circle, Member } from "./types.ts";

const cache = new Map<string, ExplainResult>();

export function useExplain(member: Member, circle: Circle, advance: BridgeAdvance | null) {
  const risk = riskInCircle(member, circle);
  // Everything the text depends on: a change here means new text.
  const key = JSON.stringify([
    member.id,
    member.name,
    circle.id,
    circle.winners.includes(member.id),
    risk.score,
    member.history,
    advance && [advance.month, advance.status, advance.amount],
  ]);
  const [answered, setAnswered] = useState<{ key: string; result: ExplainResult } | null>(null);

  useEffect(() => {
    if (cache.has(key)) return;
    let live = true;
    fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member, circle, advance }),
    })
      .then((r) => (r.ok ? (r.json() as Promise<ExplainResult>) : null))
      .catch(() => null)
      .then((result) => {
        const final = result ?? templateResult({ member, circle, advance }, "Template text: the explain route could not be reached");
        cache.set(key, final);
        if (live) setAnswered({ key, result: final });
      });
    return () => {
      live = false;
    };
    // `key` captures every input that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const result = cache.get(key) ?? (answered?.key === key ? answered.result : null);
  return {
    pending: result === null,
    result: result ?? templateResult({ member, circle, advance }, ""),
  };
}
