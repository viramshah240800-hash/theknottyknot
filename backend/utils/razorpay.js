import { createHmac, timingSafeEqual } from "node:crypto";

export function getRazorpayCredentials(env = process.env) {
  const keyId = env.RAZORPAY_KEY_ID?.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  return keyId && keySecret ? { keyId, keySecret } : null;
}

export function createRazorpaySignature(orderId, paymentId, keySecret) {
  return createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

export function isValidRazorpaySignature(orderId, paymentId, signature, keySecret) {
  if (typeof signature !== "string" || !/^[a-f\d]{64}$/i.test(signature)) {
    return false;
  }

  const expected = Buffer.from(
    createRazorpaySignature(orderId, paymentId, keySecret),
    "hex",
  );
  const received = Buffer.from(signature, "hex");
  return timingSafeEqual(expected, received);
}
