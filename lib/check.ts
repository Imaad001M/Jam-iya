// Check a payout: anyone with a draw code can run that draw again and see the
// same person come out. The code is the randomizer's seed, scrambled (it can be
// undone exactly), so the check uses only the code and the list of people
// still waiting at that draw.

import { DRAW_DAY } from "./rules.ts";
import { seeded, unscramble } from "./random.ts";
import { drawCode } from "./simulate.ts";
import type { Circle, Clock, DemoState } from "./types.ts";

export type DrawCheck = {
  code: string;
  circle: Circle;
  index: number; // 0-based draw number
  date: Clock;
  pool: string[]; // member ids still waiting at this draw, in the order they joined
  roll: number; // the first random number from the code, in [0, 1)
  pick: number; // 0-based position in the pool the roll lands on
  winnerId: string; // who the re-run picks
  recordedId: string; // who the payout record says got paid
  matches: boolean;
};

/** Upper case, no spaces: "3a9f 01c2" -> "3A9F01C2". */
export function normalizeCode(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export const CODE_PATTERN = /^[0-9A-F]{8}$/;

/** Run the draw for `code` again. Null if the code is malformed or no payout has it. */
export function checkDraw(state: DemoState, raw: string): DrawCheck | null {
  const code = normalizeCode(raw);
  if (!CODE_PATTERN.test(code)) return null;
  for (const circle of state.circles) {
    if (circle.startMonth === null) continue;
    for (let index = 0; index < circle.winners.length; index++) {
      if (drawCode(circle.id, index) !== code) continue;
      const before = circle.winners.slice(0, index);
      const pool = circle.memberIds.filter((id) => !before.includes(id));
      // The code is the randomizer's seed, scrambled: unscramble it to get the seed back.
      const roll = seeded(unscramble(parseInt(code, 16)))();
      const pick = Math.floor(roll * pool.length);
      const winnerId = pool[pick];
      const recordedId = circle.winners[index];
      return {
        code,
        circle,
        index,
        date: { month: circle.startMonth + index, day: DRAW_DAY },
        pool,
        roll,
        pick,
        winnerId,
        recordedId,
        matches: winnerId === recordedId,
      };
    }
  }
  return null;
}

/** Every payout so far, newest first: for the "pick one" list. */
export function allDraws(state: DemoState): { circle: Circle; index: number; code: string }[] {
  return state.circles
    .flatMap((circle) => circle.winners.map((_, index) => ({ circle, index, code: drawCode(circle.id, index) })))
    .reverse();
}
