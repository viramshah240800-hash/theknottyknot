import { createHmac, timingSafeEqual } from "node:crypto";

export function getRazorpayCredentials(env = process.env) {
  const keyId = env.RAZORPAY_KEY_ID?.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  return keyId && keySecret ? { keyId, keySecret } : null;
}

export async function razorpayRequest(path, credentials, options = {}) {
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      ...options,
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${credentials.keyId}:${credentials.keySecret}`,
        ).toString("base64")}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch (error) {
    console.error("Could not connect to Razorpay.", error);
    throw Object.assign(
      new Error("Could not connect to the payment provider."),
      { statusCode: 502, expose: true },
    );
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw Object.assign(
      new Error("The payment provider returned an invalid response."),
      { statusCode: 502, expose: true },
    );
  }
  if (!response.ok) {
    throw Object.assign(
      new Error("The payment provider could not process this request."),
      { statusCode: 502, expose: true },
    );
  }

  return data;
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
