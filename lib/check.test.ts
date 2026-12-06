// Tests for Check a payout (lib/check.ts): every recorded payout re-runs from its code alone.
import { test } from "node:test";
import assert from "node:assert/strict";

import { allDraws, checkDraw } from "./check.ts";
import { joinCircle, signUp } from "./matching.ts";
import { DEMO_PROFILES, createSeed } from "./seed.ts";
import { advanceToNextDraw, drawCode } from "./simulate.ts";
import type { DemoState } from "./types.ts";

const faisal = DEMO_PROFILES.find((p) => p.key === "faisal")!.profile;

// A whole 6-month circle, every payout done.
let done: DemoState = joinCircle(signUp(createSeed(), faisal), 50, 6).state;
for (let i = 0; i < 6; i++) done = advanceToNextDraw(done);

test("every payout re-runs to the same person from its code", () => {
  const draws = allDraws(done);
  assert.equal(draws.length, 6);
  for (const d of draws) {
    const c = checkDraw(done, d.code)!;
    assert.ok(c, `code ${d.code} found`);
    assert.equal(c.index, d.index);
    assert.equal(c.pool.length, 6 - d.index, "one fewer person waiting each payout");
    assert.ok(c.roll >= 0 && c.roll < 1);
    assert.equal(c.winnerId, c.pool[c.pick]);
    assert.equal(c.winnerId, d.circle.winners[d.index]);
    assert.ok(c.matches);
  }
});

test("codes are forgiving about case and spaces", () => {
  const code = drawCode(done.circles[0].id, 2);
  const messy = ` ${code.slice(0, 4).toLowerCase()} ${code.slice(4)} `;
  assert.equal(checkDraw(done, messy)?.index, 2);
});

test("unknown or malformed codes find nothing", () => {
  assert.equal(checkDraw(done, ""), null);
  assert.equal(checkDraw(done, "XYZ"), null);
  assert.equal(checkDraw(done, "00000000"), null);
  // A code for a payout that has not happened yet.
  const fresh = joinCircle(signUp(createSeed(), faisal), 50, 6).state;
  assert.equal(checkDraw(fresh, drawCode(done.circles[0].id, 0)), null);
});

test("the scramble can be undone exactly", async () => {
  const { scramble, unscramble } = await import("./random.ts");
  for (const n of [0, 1, 2, 0xffffffff, 0x12345678, 0x80000000]) assert.equal(unscramble(scramble(n)), n);
  let x = 7;
  for (let i = 0; i < 10_000; i++) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    assert.equal(unscramble(scramble(x)), x);
  }
});

test("codes in one circle look nothing alike", () => {
  const id = done.circles[0].id;
  const codes = [0, 1, 2, 3, 4, 5].map((i) => drawCode(id, i));
  for (let a = 0; a < codes.length; a++) {
    for (let b = a + 1; b < codes.length; b++) {
      const same = [...codes[a]].filter((ch, i) => ch === codes[b][i]).length;
      assert.ok(same <= 4, `${codes[a]} and ${codes[b]} share ${same} of 8 characters in place`);
    }
  }
});
