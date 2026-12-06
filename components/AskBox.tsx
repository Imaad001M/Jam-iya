"use client";

// Ask a question about your circle. Tap a suggested question or type one.
// The ready answer (lib/answers.ts) is built here at once; if /api/explain
// returns an AI-worded answer within the time limit, it replaces it.
// In Arabic the ready answer is shown, translated: the AI writes English only.
import { useRef, useState } from "react";
import { MAX_QUESTION_CHARS, SUGGESTED_QUESTIONS, templateAnswer, type AskInput, type AskResult } from "@/lib/answers";
import { AI_TIMEOUT_MS } from "@/lib/explain";
import { useT } from "@/lib/lang";
import type { BridgeAdvance, Circle, Clock, Member } from "@/lib/types";

type Answered = { question: string; result: AskResult | null; ready: string };

export function AskBox({ member, circle, advance, clock }: { member: Member; circle: Circle; advance: BridgeAdvance | null; clock: Clock }) {
  const [draft, setDraft] = useState("");
  const [answered, setAnswered] = useState<Answered | null>(null);
  const asked = useRef(0);
  const { t, lang } = useT();

  function ask(raw: string) {
    const question = raw.trim().slice(0, MAX_QUESTION_CHARS);
    if (!question) return;
    const input: AskInput = { member, circle, advance, clock, question };
    const id = ++asked.current;
    const readyText = templateAnswer(input);
    setDraft("");
    if (lang === "ar") {
      setAnswered({ question, result: { answer: readyText, source: "template", note: "Template text: Arabic uses the ready answers" }, ready: readyText });
      return;
    }
    setAnswered({ question, result: null, ready: readyText });

    const ready = (note: string): AskResult => ({ answer: readyText, source: "template", note });
    const controller = new AbortController();
    // A little over the server's own limit, so its template comes back first when it can.
    const timer = window.setTimeout(() => controller.abort(), AI_TIMEOUT_MS + 1000);
    fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<AskResult>) : null))
      .catch(() => null)
      .then((result) => {
        window.clearTimeout(timer);
        // Only the latest question gets its answer shown.
        if (id === asked.current) setAnswered({ question, result: result ?? ready("Template text: the explain route could not be reached"), ready: readyText });
      });
  }

  return (
    <section className="flex flex-col gap-6 border-t border-rule pt-10" aria-labelledby="ask-heading">
      <div className="flex flex-col gap-1">
        <h2 id="ask-heading">{t("Ask a question")}</h2>
        <p className="text-sm text-muted">{t("About your payout, what you pay, your deposit or your risk score")}</p>
      </div>

      <ul className="ask-suggestions" aria-label={t("Suggested questions")}>
        {SUGGESTED_QUESTIONS.map((q) => (
          <li key={q}>
            <button type="button" className="btn btn-secondary" onClick={() => ask(t(q))}>{t(q)}</button>
          </li>
        ))}
      </ul>

      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <label htmlFor="ask-input" className="visually-hidden">{t("Your question")}</label>
        <input
          id="ask-input"
          className="input"
          value={draft}
          maxLength={MAX_QUESTION_CHARS}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t("Type your question")}
          autoComplete="off"
        />
        <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>{t("Ask")}</button>
      </form>

      {answered ? (
        <div className="flex flex-col gap-3" aria-live="polite">
          <p className="text-sm text-muted">{lang === "ar" ? `سألت: ${answered.question}` : `You asked: ${answered.question}`}</p>
          {answered.result ? (
            // Where the answer came from is for the presenter only, like the risk text.
            <blockquote className="nudge" data-text-source={answered.result.note}>
              {lang === "ar" ? t(answered.ready) : answered.result.answer}
            </blockquote>
          ) : (
            <p className="nudge text-muted" aria-busy="true">{t("Finding the answer…")}</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
