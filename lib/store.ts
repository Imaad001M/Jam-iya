"use client";

// The demo store: one DemoState in memory, saved to localStorage so a page
// refresh keeps the demo where it was. No libraries: React's
// useSyncExternalStore reads it, and every change notifies subscribers.
//
// The server always renders the seed. In the browser the saved state (if any)
// takes over right after hydration.

import { useSyncExternalStore } from "react";
import { createSeed } from "./seed.ts";
import { acceptOffer, applySuggestedOrder, declineOffer } from "./actions.ts";
import { advanceMonth } from "./simulate.ts";
import type { DemoState } from "./types.ts";

export const STORAGE_KEY = "jamiya-demo";
// Bump when the shape of DemoState or the seed changes, so old saves are ignored.
export const STORAGE_VERSION = 3;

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
      Array.isArray(s.members) &&
      Array.isArray(s.circles) &&
      Array.isArray(s.contributions) &&
      Array.isArray(s.advances) &&
      Array.isArray(s.scenario) &&
      Array.isArray(s.events);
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
  state = update(getDemoState());
  save(state);
  emit();
}

/** Settle this month and move the clock on (the Fast-forward button). */
export function fastForward() {
  updateDemo(advanceMonth);
}

export function acceptBridgeOffer(memberId: string, circleId: string, month: number) {
  updateDemo((s) => acceptOffer(s, memberId, circleId, month));
}

export function declineBridgeOffer(memberId: string, circleId: string, month: number) {
  updateDemo((s) => declineOffer(s, memberId, circleId, month));
}

export function applyOrder(circleId: string) {
  updateDemo((s) => applySuggestedOrder(s, circleId));
}

/** Put everything back to the seed. */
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
