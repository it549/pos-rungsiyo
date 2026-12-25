import { test } from "node:test";
import assert from "node:assert/strict";
import { thaiPaymentText } from "../lib/paymentSound.ts";

test("the spoken line is Thai, with satang only when there are some", () => {
  assert.equal(thaiPaymentText(146), "ได้รับเงิน 146 บาท");
  assert.equal(thaiPaymentText(1250.5), "ได้รับเงิน 1250 บาท 50 สตางค์");
  assert.equal(thaiPaymentText(0.1 + 0.2), "ได้รับเงิน 0 บาท 30 สตางค์");
});
