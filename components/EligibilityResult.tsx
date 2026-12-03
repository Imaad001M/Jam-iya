// The entry check's verdict and every reason behind it.
import { formatOMR } from "@/lib/format";
import { AFFORDABILITY_CAP } from "@/lib/rules";
import type { Eligibility, Member } from "@/lib/types";

export function EligibilityResult({
  member,
  circleName,
  result,
}: {
  member: Member;
  circleName: string;
  result: Eligibility;
}) {
  return (
    <div className="result" data-allowed={result.allowed}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="chip" data-tone={result.allowed ? "risk-green" : "missed"}>
          {result.allowed ? "Eligible" : "Blocked"}
        </span>
        <h3>
          {member.name} {result.allowed ? "can join" : "cannot join"} {circleName}
        </h3>
      </div>

      <ul className="reasons">
        {result.reasons.map((r) => (
          <li key={r.text} data-kind={r.kind}>
            {r.text}
          </li>
        ))}
      </ul>

      <dl className="facts">
        <div>
          <dt>Verified salary</dt>
          <dd className="figure text-lg">{formatOMR(member.monthlyIncome)}</dd>
        </div>
        <div>
          <dt>Largest pot allowed ({Math.round(AFFORDABILITY_CAP * 100)}%)</dt>
          <dd className="figure text-lg">{formatOMR(member.monthlyIncome * AFFORDABILITY_CAP)}</dd>
        </div>
        <div>
          <dt>Credit score</dt>
          <dd className="figure text-lg">{member.creditScore ?? "None (thin-file)"}</dd>
        </div>
      </dl>
    </div>
  );
}
