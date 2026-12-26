import assert from "node:assert/strict";
import { test } from "node:test";
import { wrapText } from "../lib/wrapText.ts";

const chars = (s: string) => s.length;

test("short text stays on one line", () => {
  assert.deepEqual(wrapText("Mask green", 20, chars, 3), ["Mask green"]);
});

test("Thai without spaces wraps within the width and keeps every character", () => {
  const name = "หน้ากากอนามัยสีเขียวสำหรับใช้ในโรงงาน";
  const lines = wrapText(name, 16, chars, 5);
  assert.ok(lines.length > 1 && lines.every((l) => l.length <= 16));
  assert.equal(lines.join(""), name);
});

test("extra lines are cut with an ellipsis", () => {
  const lines = wrapText("one two three four five six", 8, chars, 2);
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith("…") && lines[1].length <= 8);
});
