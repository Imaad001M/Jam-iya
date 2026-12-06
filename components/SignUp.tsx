"use client";

// Sign up (simulated). No real login: pick a ready-made person or enter your
// own figures. Says up front what the bank checks before anyone can join.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUREAU_RESULTS, DEMO_PROFILES } from "@/lib/seed";
import { formatSalary } from "@/lib/format";
import { useT } from "@/lib/lang";
import { signUpUser, useHydrated } from "@/lib/store";
import type { Profile } from "@/lib/types";

// Highest monthly salary the form accepts, in OMR. Stops "Infinity" or typos
// like 1e9 from making every amount look affordable.
const MAX_SALARY = 100_000;

export function SignUp() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [name, setName] = useState("");
  const [income, setIncome] = useState("800");
  const [payday, setPayday] = useState("25");
  const [bureau, setBureau] = useState("good");
  const [employer, setEmployer] = useState("");
  const [tried, setTried] = useState(false);
  const { t } = useT();

  const incomeN = Number(income);
  const paydayN = Number(payday);
  const errors = {
    name: name.trim() ? "" : t("Please write your name"),
    income: !income.trim()
      ? t("Please write your salary")
      : Number.isFinite(incomeN) && incomeN >= 1 && incomeN <= MAX_SALARY
        ? ""
        : t("Write a salary from 1 to {a}", { a: MAX_SALARY.toLocaleString("en") }),
    payday: Number.isInteger(paydayN) && paydayN >= 1 && paydayN <= 30 ? "" : t("Write a day from 1 to 30"),
  };
  const valid = Object.values(errors).every((e) => !e);

  function finish(profile: Profile) {
    signUpUser(profile);
    router.push("/join");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!valid) return;
    const score = BUREAU_RESULTS.find((b) => b.key === bureau)?.score ?? null;
    finish({ name: name.trim(), monthlyIncome: incomeN, paydayDay: paydayN, creditScore: score, employer: employer.trim() || null });
  }

  const show = (field: keyof typeof errors) => (tried ? errors[field] : "");

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label={t("Loading")} />;

  return (
    <div className="flex flex-col gap-12">
      <div className="disclosure">
        <h3>{t("What we check")}</h3>
        <ul>
          <li>
            <strong>{t("Your credit score.")}</strong> {t("It must be 500 or more. No score yet? We check your salary instead.")}
          </li>
          <li>
            <strong>{t("Your salary.")}</strong> {t("What you pay each month can be at most 40% of your monthly salary.")}
          </li>
        </ul>
      </div>

      <section className="flex flex-col gap-4" aria-labelledby="people-heading">
        <h1 id="people-heading" className="h2">{t("Quick start: pick a person")}</h1>
        <ul className="persona-grid">
          {DEMO_PROFILES.map((p) => (
            <li key={p.key}>
              <button type="button" className="persona" onClick={() => finish(p.profile)}>
                <span className="font-medium">{t(p.profile.name ?? "")}</span>
                <span className="text-sm text-muted">{t(p.shows)}</span>
                <span className="text-sm">
                  {t("Salary {$a}, score {s}", { a: formatSalary(p.profile.monthlyIncome), s: p.profile.creditScore ?? "none" })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-6 border-t border-rule pt-10" aria-labelledby="own-heading">
        <h2 id="own-heading">{t("Or create a new profile")}</h2>
        <form onSubmit={onSubmit} noValidate className="grid max-w-2xl gap-x-6 gap-y-2 sm:grid-cols-2">
          <div className="field sm:col-span-2">
            <label htmlFor="su-name">{t("Name")}</label>
            <input id="su-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" aria-invalid={!!show("name")} aria-describedby="su-name-help" />
            <p id="su-name-help" className="help" data-error={!!show("name")}>{show("name") || t("Others will not see it")}</p>
          </div>
          <div className="field">
            <label htmlFor="su-income">{t("Monthly salary (OMR)")}</label>
            <input id="su-income" className="input" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} aria-invalid={!!show("income")} aria-describedby="su-income-help" />
            <p id="su-income-help" className="help" data-error={!!show("income")}>{show("income") || ""}</p>
          </div>
          <div className="field">
            <label htmlFor="su-payday">{t("Payday (day of the month)")}</label>
            <input id="su-payday" className="input" inputMode="numeric" value={payday} onChange={(e) => setPayday(e.target.value)} aria-invalid={!!show("payday")} aria-describedby="su-payday-help" />
            <p id="su-payday-help" className="help" data-error={!!show("payday")}>{show("payday") || ""}</p>
          </div>
          <div className="field">
            <label htmlFor="su-bureau">{t("Credit score (demo)")}</label>
            <select id="su-bureau" className="input" value={bureau} onChange={(e) => setBureau(e.target.value)} aria-describedby="su-bureau-help">
              {BUREAU_RESULTS.map((b) => (
                <option key={b.key} value={b.key}>{t(b.label)}</option>
              ))}
            </select>
            <p id="su-bureau-help" className="help" />
          </div>
          <div className="field">
            <label htmlFor="su-employer">{t("Where you work (optional)")}</label>
            <input id="su-employer" className="input" value={employer} onChange={(e) => setEmployer(e.target.value)} autoComplete="organization" aria-describedby="su-employer-help" />
            <p id="su-employer-help" className="help">{t("Employer pilot: we match you only with colleagues paid on your payday.")}</p>
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className="btn btn-primary">{t("Sign up")}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
