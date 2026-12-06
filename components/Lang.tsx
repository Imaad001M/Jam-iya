"use client";

// The language switch in the top bar, and <T> for text in server components.
import Link from "next/link";
import { useEffect } from "react";
import { Ring } from "@/components/Ring";
import { applyLang, setLang, useT } from "@/lib/lang";

/** Shows the other language, in that language: "عربي" while in English, "English" while in Arabic. */
export function LangSwitch() {
  const { lang } = useT();
  // Keep <html> in step if the saved choice arrives after the first paint.
  useEffect(() => applyLang(lang), [lang]);
  const other = lang === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      className="nav-link lang-switch"
      lang={other}
      onClick={() => setLang(other)}
      aria-label={other === "ar" ? "العربية" : "English"}
    >
      {other === "ar" ? "عربي" : "English"}
    </button>
  );
}

/** Translated text inside a server component. */
export function T({ children }: { children: string }) {
  const { t } = useT();
  return <>{t(children)}</>;
}

/** The home link in the top bar: the logo, and the name on wider screens. */
export function Wordmark() {
  const { t } = useT();
  return (
    <Link href="/" className="wordmark flex items-center gap-2" aria-label={t("Jam'iya home")}>
      <Ring />
      <span className="hide-sm">{t("Jam’iya")}</span>
    </Link>
  );
}
