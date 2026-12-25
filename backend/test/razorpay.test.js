import assert from "node:assert/strict";
import test from "node:test";
import { getRazorpayCredentials } from "../utils/razorpay.js";

test("Razorpay is configured only when both credentials are present", () => {
  assert.equal(getRazorpayCredentials({}), null);
  assert.equal(
    getRazorpayCredentials({ RAZORPAY_KEY_ID: "key_id" }),
    null,
  );
  assert.deepEqual(
    getRazorpayCredentials({
      RAZORPAY_KEY_ID: " key_id ",
      RAZORPAY_KEY_SECRET: " key_secret ",
    }),
    { keyId: "key_id", keySecret: "key_secret" },
  );
});
