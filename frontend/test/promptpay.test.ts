import { test } from "node:test";
import assert from "node:assert/strict";
import { isPromptPayId, promptPayPayload } from "../lib/promptpay.ts";

test("PromptPay text matches the published example", () => {
  assert.equal(promptPayPayload("0000000000"), "00020101021129370016A000000677010111011300660000000005802TH530376463048956");
});

test("the amount and the kind of ID are encoded", () => {
  const phone = promptPayPayload("0812345678", 125.5);
  assert.match(phone, /^000201010212/);
  assert.match(phone, /5406125\.506304[0-9A-F]{4}$/);
  assert.match(phone, /01130066812345678/);
  assert.match(promptPayPayload("1234567890123", 1), /02131234567890123/);
  assert.equal(isPromptPayId("812345678"), false);
  assert.throws(() => promptPayPayload("abc"));
});
