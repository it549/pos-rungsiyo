import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuickAdd } from "../lib/quickAdd.ts";

test("a leading N* is a quantity, other numbers belong to the search", () => {
  assert.deepEqual(parseQuickAdd("3*เทป 12"), { qty: 3, term: "เทป 12" });
  assert.deepEqual(parseQuickAdd(" 5 × "), { qty: 5, term: "" });
  assert.deepEqual(parseQuickAdd("12mm"), { qty: 1, term: "12mm" });
  assert.deepEqual(parseQuickAdd("8850001"), { qty: 1, term: "8850001" });
  assert.deepEqual(parseQuickAdd("0*x"), { qty: 1, term: "x" });
});
