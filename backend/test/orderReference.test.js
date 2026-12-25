import assert from "node:assert/strict";
import test from "node:test";
import formatOrderReference from "../utils/orderReference.js";

test("order references preserve the full unique order ID", () => {
  const firstId = "507f1f77bcf86cd799439011";
  const secondId = "607f1f77bcf86cd799439011";

  assert.equal(formatOrderReference(firstId), "TK-507F1F77BCF86CD799439011");
  assert.notEqual(formatOrderReference(firstId), formatOrderReference(secondId));
});
