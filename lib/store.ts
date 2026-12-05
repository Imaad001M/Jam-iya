"use client";

// The demo store: one DemoState in memory, saved to localStorage so a page
// refresh keeps the demo where it was. No libraries: React's
// useSyncExternalStore reads it, and every change notifies subscribers.
//
// The server always renders the seed. In the browser the saved state (if any)
// takes over right after hydration.

import { useSyncExternalStore } from "react";
import { addApplicant, joinCircle, signUp } from "./matching.ts";
import { createSeed } from "./seed.ts";
import { advanceToNextDraw } from "./simulate.ts";
import type { DemoState, Profile } from "./types.ts";

export const STORAGE_KEY = "jamiya-demo";
// Bump when the shape of DemoState or the seed changes, so old saves are ignored.
export const STORAGE_VERSION = 5;

type Saved = { version: number; state: DemoState };

const seedSnapshot: DemoState = createSeed();

let state: DemoState | null = null; // loaded lazily on first read in the browser
const listeners = new Set<() => void>();

/** Parse a saved value. Returns null for anything missing, old or malformed. */
export function parseSaved(raw: string | null): DemoState | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Partial<Saved>;
    if (saved.version !== STORAGE_VERSION || !saved.state) return null;
    const s = saved.state;
    const ok =
      !!s.clock &&
      typeof s.clock.month === "number" &&
      !!s.demo &&
      [s.members, s.circles, s.contributions, s.advances, s.deposits, s.notifications, s.events].every(Array.isArray);
    return ok ? s : null;
  } catch {
    return null;
  }
}

function load(): DemoState {
  if (typeof window === "undefined") return seedSnapshot;
  try {
    return parseSaved(window.localStorage.getItem(STORAGE_KEY)) ?? createSeed();
  } catch {
    return createSeed(); // storage blocked (private mode): run from memory only
  }
}

function save(next: DemoState) {
  try {
    const saved: Saved = { version: STORAGE_VERSION, state: next };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the demo keeps working in memory.
  }
}

function emit() {
  for (const listener of listeners) listener();
}

export function getDemoState(): DemoState {
  if (state === null) state = load();
  return state;
}

/** Replace the state with the result of `update`. `update` must not mutate its input. */
export function updateDemo(update: (current: DemoState) => DemoState) {
  const next = update(getDemoState());
  if (next === state) return;
  state = next;
  save(state);
  emit();
}

// --- Actions --------------------------------------------------------------------

/** Sign up: a fresh start. No circles, no inbox, a new wallet; the old demo is cleared. */
export function signUpUser(profile: Profile) {
  updateDemo(() => signUp(createSeed(), profile));
}

/** Accept a summary. Returns the new circle's id, or null if the user may not join. */
export function joinNewCircle(contribution: number, months: number): string | null {
  let id: string | null = null;
  updateDemo((s) => {
    const result = joinCircle(s, contribution, months);
    id = result.circleId;
    return result.state;
  });
  return id;
}

/** One more matched person joins (the waiting room calls this on a timer). */
export function matchOne(circleId: string) {
  updateDemo((s) => addApplicant(s, circleId));
}

/** Run the calendar to the next draw day (the Fast-forward button). */
export function fastForward() {
  updateDemo(advanceToNextDraw);
}

/** Presenter switch: you hit an unexpected expense before the next draw. */
export function setShortNextDraw(on: boolean) {
  updateDemo((s) => ({ ...s, demo: { ...s.demo, shortNextDraw: on } }));
}

export function markNotificationsRead() {
  updateDemo((s) =>
    s.notifications.some((n) => !n.read) ? { ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) } : s,
  );
}

/** Put everything back to the empty seed. */
export function resetDemo() {
  state = createSeed();
  save(state);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  // Keep two open tabs in step (e.g. presenter view and audience view).
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    state = parseSaved(event.newValue) ?? createSeed();
    emit();
  };
  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The whole demo state, re-rendering on every change. */
export function useDemo(): DemoState {
  return useSyncExternalStore(subscribe, getDemoState, () => seedSnapshot);
}

const noop = () => () => {};

/** False on the server and during hydration, true after: lets screens show a skeleton instead of the empty seed. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
