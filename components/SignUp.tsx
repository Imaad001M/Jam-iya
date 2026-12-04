"use client";

// Sign up (simulated). No real login: pick a ready-made person or enter your
// own figures. Says up front what the bank checks before anyone can join.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUREAU_RESULTS, DEMO_PROFILES } from "@/lib/seed";
import { formatSalary } from "@/lib/format";
import { you } from "@/lib/matching";
import { signUpUser, useDemo, useHydrated } from "@/lib/store";
import type { Profile } from "@/lib/types";

export function SignUp() {
  const router = useRouter();
  const me = you(useDemo());
  const hydrated = useHydrated();
  const [name, setName] = useState("");
  const [income, setIncome] = useState("800");
  const [payday, setPayday] = useState("25");
  const [wallet, setWallet] = useState("200");
  const [bureau, setBureau] = useState("good");
  const [tried, setTried] = useState(false);

  const incomeN = Number(income);
  const paydayN = Number(payday);
  const walletN = Number(wallet);
  const errors = {
    name: name.trim() ? "" : "Please write your name",
    income: incomeN > 0 ? "" : "Please write your salary",
    payday: Number.isInteger(paydayN) && paydayN >= 1 && paydayN <= 30 ? "" : "Write a day from 1 to 30",
    wallet: walletN >= 0 && wallet !== "" ? "" : "Write 0 or more",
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
    finish({ name: name.trim(), monthlyIncome: incomeN, paydayDay: paydayN, creditScore: score, walletBalance: walletN });
  }

  const show = (field: keyof typeof errors) => (tried ? errors[field] : "");

  if (!hydrated) return <div className="skeleton h-64 w-full" aria-busy="true" aria-label="Loading" />;

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-4">
        <h1>{me ? "Change person" : "Sign up"}</h1>
        <div className="disclosure">
          <h3>We check 2 things</h3>
          <ul>
            <li>
              <strong>Your credit score.</strong> It must be 500 or more. No score yet? We check your salary instead.
            </li>
            <li>
              <strong>Your salary.</strong> What you pay each month can be at most 40% of your monthly salary.
            </li>
          </ul>
        </div>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="people-heading">
        <h2 id="people-heading">Quick start: pick a person</h2>
        <ul className="persona-grid">
          {DEMO_PROFILES.map((p) => (
            <li key={p.key}>
              <button type="button" className="persona" onClick={() => finish(p.profile)}>
                <span className="font-medium">{p.profile.name}</span>
                <span className="text-sm text-muted">{p.shows}</span>
                <span className="text-sm">
                  Salary {formatSalary(p.profile.monthlyIncome)}, score {p.profile.creditScore ?? "none"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-6 border-t border-rule pt-10" aria-labelledby="own-heading">
        <h2 id="own-heading">Or create a new profile</h2>
        <form onSubmit={onSubmit} noValidate className="grid max-w-2xl gap-x-6 gap-y-2 sm:grid-cols-2">
          <div className="field sm:col-span-2">
            <label htmlFor="su-name">Name</label>
            <input id="su-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" aria-invalid={!!show("name")} aria-describedby="su-name-help" />
            <p id="su-name-help" className="help" data-error={!!show("name")}>{show("name") || "Others will not see it"}</p>
          </div>
          <div className="field">
            <label htmlFor="su-income">Monthly salary (OMR)</label>
            <input id="su-income" className="input" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} aria-invalid={!!show("income")} aria-describedby="su-income-help" />
            <p id="su-income-help" className="help" data-error={!!show("income")}>{show("income") || ""}</p>
          </div>
          <div className="field">
            <label htmlFor="su-payday">Payday (day of the month)</label>
            <input id="su-payday" className="input" inputMode="numeric" value={payday} onChange={(e) => setPayday(e.target.value)} aria-invalid={!!show("payday")} aria-describedby="su-payday-help" />
            <p id="su-payday-help" className="help" data-error={!!show("payday")}>{show("payday") || ""}</p>
          </div>
          <div className="field">
            <label htmlFor="su-wallet">Money in your wallet now (OMR)</label>
            <input id="su-wallet" className="input" inputMode="decimal" value={wallet} onChange={(e) => setWallet(e.target.value)} aria-invalid={!!show("wallet")} aria-describedby="su-wallet-help" />
            <p id="su-wallet-help" className="help" data-error={!!show("wallet")}>{show("wallet") || ""}</p>
          </div>
          <div className="field">
            <label htmlFor="su-bureau">Credit score (demo)</label>
            <select id="su-bureau" className="input" value={bureau} onChange={(e) => setBureau(e.target.value)} aria-describedby="su-bureau-help">
              {BUREAU_RESULTS.map((b) => (
                <option key={b.key} value={b.key}>{b.label}</option>
              ))}
            </select>
            <p id="su-bureau-help" className="help" />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className="btn btn-primary">Sign up</button>
          </div>
        </form>
      </section>
    </div>
  );
}
