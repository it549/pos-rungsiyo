import { test } from "node:test";
import assert from "node:assert/strict";
import { fromThaiLayout } from "../lib/thaiKeys.ts";

test("a barcode scanned on the Thai layout reads as the original keys", () => {
  assert.equal(fromThaiLayout("คคถจๅ/-ภุึตข"), "88501234679-");
  assert.equal(fromThaiLayout("/-/-"), "2323");
  assert.equal(fromThaiLayout("ฤิ-ๅ"), "Ab31");
});

test("an ordinary scan is left alone", () => {
  assert.equal(fromThaiLayout("8850012"), "8850012");
  assert.equal(fromThaiLayout("AB-12/3"), "AB-12/3");
});
