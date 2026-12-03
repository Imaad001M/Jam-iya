"use client";

// Start a new circle: terms, then members, each with a live entry check.
// The pot grows as members are ticked, so every check re-runs as you go.
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { buildCircle, draftProblems, nextCircleId, type CircleDraft, type DraftProblem } from "@/lib/circle";
import { formatOMR } from "@/lib/format";
import { checkEligibility, minIncomeForPot, potValue } from "@/lib/rules";
import { updateDemo, useDemo } from "@/lib/store";
import type { Circle } from "@/lib/types";

export function NewCircleForm() {
  const { members, circles } = useDemo();
  const router = useRouter();

  const [name, setName] = useState("");
  const [contribution, setContribution] = useState("50");
  const [dueDay, setDueDay] = useState("27");
  const [selected, setSelected] = useState<string[]>([]);
  const [problems, setProblems] = useState<DraftProblem[]>([]);

  const nameRef = useRef<HTMLInputElement>(null);
  const contributionRef = useRef<HTMLInputElement>(null);
  const dueDayRef = useRef<HTMLInputElement>(null);
  const membersRef = useRef<HTMLFieldSetElement>(null);

  const draft: CircleDraft = {
    name,
    contribution: Number(contribution),
    dueDay: Number(dueDay),
    memberIds: selected,
  };
  // A stand-in circle for the live checks: the pot is what the draft would hold.
  const probe: Circle = {
    id: "draft",
    name: name.trim() || "this circle",
    contribution: draft.contribution > 0 ? draft.contribution : 0,
    memberIds: selected,
    payoutOrder: selected,
    dueDay: draft.dueDay,
    startMonth: 0,
    currentMonth: 0,
  };
  const pot = potValue(probe);

  const problemFor = (field: DraftProblem["field"]) => problems.find((p) => p.field === field)?.text;

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = draftProblems(draft, members);
    setProblems(found);
    if (found.length > 0) {
      // Focus the first field that needs attention.
      const refs = { name: nameRef, contribution: contributionRef, dueDay: dueDayRef, members: membersRef };
      refs[found[0].field].current?.focus();
      return;
    }
    const month = circles[0]?.currentMonth ?? 0;
    const id = nextCircleId(circles);
    const circle = buildCircle(draft, members, id, month);
    updateDemo((s) => ({ ...s, circles: [...s.circles, circle] }));
    router.push(`/circles/${id}`);
  }

  return (
    <form className="flex flex-col gap-8" onSubmit={submit} noValidate>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="field">
          <label htmlFor="new-name">Circle name</label>
          <input
            ref={nameRef}
            id="new-name"
            name="name"
            className="input"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(problemFor("name"))}
            aria-describedby="new-name-help"
          />
          <p id="new-name-help" className="help" data-error={Boolean(problemFor("name"))}>
            {problemFor("name") ?? ""}
          </p>
        </div>

        <div className="field">
          <label htmlFor="new-contribution">Contribution a month (OMR)</label>
          <input
            ref={contributionRef}
            id="new-contribution"
            name="contribution"
            className="input num"
            type="number"
            inputMode="decimal"
            min="0.001"
            step="0.001"
            value={contribution}
            onChange={(e) => setContribution(e.target.value)}
            aria-invalid={Boolean(problemFor("contribution"))}
            aria-describedby="new-contribution-help"
          />
          <p id="new-contribution-help" className="help" data-error={Boolean(problemFor("contribution"))}>
            {problemFor("contribution") ?? ""}
          </p>
        </div>

        <div className="field">
          <label htmlFor="new-due">Due day each month</label>
          <input
            ref={dueDayRef}
            id="new-due"
            name="dueDay"
            className="input num"
            type="number"
            inputMode="numeric"
            min="1"
            max="28"
            step="1"
            value={dueDay}
            onChange={(e) => setDueDay(e.target.value)}
            aria-invalid={Boolean(problemFor("dueDay"))}
            aria-describedby="new-due-help"
          />
          <p id="new-due-help" className="help" data-error={Boolean(problemFor("dueDay"))}>
            {problemFor("dueDay") ?? ""}
          </p>
        </div>
      </div>

      {/* Live totals: pot and duration follow the members ticked below. */}
      <dl className="facts" aria-live="polite">
        <div>
          <dt>Pot each month</dt>
          <dd className="figure text-2xl">{formatOMR(pot)}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd className="figure text-2xl">
            {selected.length} {selected.length === 1 ? "month" : "months"}
          </dd>
        </div>
        <div>
          <dt>Income each member needs</dt>
          <dd className="figure text-2xl">{pot > 0 ? formatOMR(minIncomeForPot(pot)) : "–"}</dd>
        </div>
      </dl>

      <fieldset ref={membersRef} tabIndex={-1} className="flex flex-col gap-2" aria-describedby="new-members-help">
        <legend className="mb-2 font-medium">Members</legend>
        <p className="text-sm text-muted">
          Each check counts the member in the pot, so ticking more members raises the income everyone needs.
        </p>
        <ul className="member-list">
          {members.map((m) => {
            const result = checkEligibility(m, probe);
            const isOn = selected.includes(m.id);
            const block = result.reasons.find((r) => r.kind === "block");
            const note = result.reasons.find((r) => r.kind === "note");
            return (
              <li key={m.id} data-on={isOn || undefined}>
                <label className="member-option">
                  <input type="checkbox" name="members" value={m.id} checked={isOn} onChange={() => toggle(m.id)} />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium">{m.name}</span>
                    <span className="text-sm text-muted">
                      {formatOMR(m.monthlyIncome)} a month, {m.employer}
                    </span>
                  </span>
                  <span className="chip" data-tone={result.allowed ? "risk-green" : "missed"}>
                    {result.allowed ? "Eligible" : "Blocked"}
                  </span>
                </label>
                {block || note ? (
                  <p className="member-reason" data-kind={block ? "block" : "note"}>
                    {(block ?? note)!.text}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p id="new-members-help" className="help" data-error={Boolean(problemFor("members"))}>
          {problemFor("members") ?? ""}
        </p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-primary">
          Create circle
        </button>
        <p className="text-sm text-muted">The payout order is set safest first. You can review it on the next screen.</p>
      </div>
    </form>
  );
}
