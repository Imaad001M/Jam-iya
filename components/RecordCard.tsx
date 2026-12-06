"use client";

// Path to credit: your payment record across all your circles, read back in
// plain words. Shown on My circles.
import { useT } from "@/lib/lang";
import { paymentRecord, recordLines } from "@/lib/record";
import type { DemoState, Member } from "@/lib/types";

export function RecordCard({ state, me }: { state: DemoState; me: Member }) {
  const record = paymentRecord(state, me.id);
  const lines = recordLines(record, me.creditScore !== null);
  const { t } = useT();

  return (
    <section className="panel flex flex-col gap-6" aria-labelledby="record-heading">
      <div className="flex flex-col gap-1">
        <h2 id="record-heading">{t("Your record")}</h2>
        <p className="text-sm text-muted">{t("Every payout day, in all your circles")}</p>
      </div>
      {record.payments > 0 ? (
        <dl className="facts">
          <div>
            <dt>{t("Paid in full")}</dt>
            <dd className="figure text-xl">{record.paidInFull}</dd>
          </div>
          <div>
            <dt>{t("We covered you")}</dt>
            <dd className="figure text-xl">{record.covered}</dd>
          </div>
          <div>
            <dt>{t("Paid back")}</dt>
            <dd className="figure text-xl">{record.paidBack}</dd>
          </div>
          <div>
            <dt>{t("Circles finished")}</dt>
            <dd className="figure text-xl">{record.finished}</dd>
          </div>
        </dl>
      ) : null}
      <ul className="flex flex-col gap-1">
        {lines.map((l) => (
          <li key={l}>{t(l)}</li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t("In a real launch, the bank would share this record with the credit bureau only with your OK.")}</p>
    </section>
  );
}
