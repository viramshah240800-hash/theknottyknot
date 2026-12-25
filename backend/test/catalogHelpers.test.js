import assert from "node:assert/strict";
import test from "node:test";
import escapeRegex from "../utils/escapeRegex.js";

test("catalog search treats user text as literal text, not a regular expression", () => {
  assert.equal(escapeRegex("flower.*(pink)"), "flower\\.\\*\\(pink\\)");
});
