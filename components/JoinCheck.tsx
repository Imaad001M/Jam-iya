"use client";

// Check one member against a running circle. The choice lives in the URL
// (?circle=…&member=…) so a presenter can open the blocked case directly.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EligibilityResult } from "@/components/EligibilityResult";
import { formatOMR } from "@/lib/format";
import { checkEligibility, potValue } from "@/lib/rules";
import { useDemo } from "@/lib/store";

export function JoinCheck() {
  const { circles, members } = useDemo();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const circle = circles.find((c) => c.id === params.get("circle")) ?? null;
  const candidates = circle ? members.filter((m) => !circle.memberIds.includes(m.id)) : [];
  const member = candidates.find((m) => m.id === params.get("member")) ?? null;

  function select(key: "circle" | "member", value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "circle") next.delete("member"); // members depend on the circle
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const result = circle && member ? checkEligibility(member, circle) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <label htmlFor="join-circle">Circle</label>
          <select
            id="join-circle"
            name="circle"
            className="input"
            value={circle?.id ?? ""}
            onChange={(e) => select("circle", e.target.value)}
          >
            <option value="">Choose a circle</option>
            {circles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}, pot {formatOMR(potValue(c))}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="join-member">Member</label>
          <select
            id="join-member"
            name="member"
            className="input"
            value={member?.id ?? ""}
            disabled={!circle}
            onChange={(e) => select("member", e.target.value)}
          >
            <option value="">{circle ? "Choose a member" : "Choose a circle first"}</option>
            {candidates.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}, {formatOMR(m.monthlyIncome)} a month
              </option>
            ))}
          </select>
        </div>
      </div>

      {result && circle && member ? (
        <>
          <EligibilityResult member={member} circleName={circle.name} result={result} />
          {result.allowed ? (
            <p className="text-muted">
              {circle.name} has already started, so new seats open when its next round begins. To start
              a circle now, use the form below.
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-muted">
          Choose a circle and a member to run the entry check: credit score, verified salary and the 40%
          affordability cap.
        </p>
      )}
    </div>
  );
}
