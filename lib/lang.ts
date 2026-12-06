"use client";

// The chosen language (English or Arabic), saved in localStorage apart from
// the demo, so Reset demo keeps it. Same pattern as the demo store: the server
// always renders English; the saved choice takes over right after hydration.
// A small script in app/layout.tsx sets lang and dir before the first paint.

import { useCallback, useSyncExternalStore } from "react";
import { translate, type Lang } from "./i18n.ts";

export const LANG_KEY = "jamiya-lang";

let current: Lang | null = null;
const listeners = new Set<() => void>();

function read(): Lang {
  try {
    return window.localStorage.getItem(LANG_KEY) === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}

function getLang(): Lang {
  if (current === null) current = read();
  return current;
}

/** Set lang and dir on <html>: Arabic reads right to left. */
export function applyLang(lang: Lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
}

export function setLang(lang: Lang) {
  current = lang;
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  applyLang(lang);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "en");
}

/** `t(english, params)`: the text in the chosen language. See lib/i18n.ts. */
export function useT() {
  const lang = useLang();
  const t = useCallback((en: string, params?: Record<string, string | number>) => translate(lang, en, params), [lang]);
  return { t, lang };
}
