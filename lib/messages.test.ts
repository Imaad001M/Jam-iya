// Tests for the message previews (lib/messages.ts).
import { test } from "node:test";
import assert from "node:assert/strict";

import { smsSize, smsSizeLine } from "./messages.ts";

test("plain English: 160 characters fit in one text message", () => {
  assert.deepEqual(smsSize("a".repeat(160)), { characters: 160, messages: 1, plain: true });
  assert.equal(smsSize("a".repeat(161)).messages, 2);
  assert.equal(smsSize("a".repeat(306)).messages, 2);
  assert.equal(smsSize("a".repeat(307)).messages, 3);
});

test("Arabic switches the message to 70 characters", () => {
  assert.deepEqual(smsSize("س".repeat(70)), { characters: 70, messages: 1, plain: false });
  assert.equal(smsSize("س".repeat(71)).messages, 2);
});

test("the size reads in plain words", () => {
  assert.equal(smsSizeLine(smsSize("Hi")), "2 characters, 1 text message");
  assert.equal(smsSizeLine(smsSize("a".repeat(200))), "200 characters, 2 text messages");
});
