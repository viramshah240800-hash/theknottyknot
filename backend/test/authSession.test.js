import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import {
  createSessionToken,
  sessionCookieName,
  setSessionCookie,
} from "../config/auth.js";

test("customer sessions persist for 30 days while admin sessions remain 7 days", () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "a-test-secret-that-is-long-enough-for-jwt";
  const cookies = [];
  const response = {
    cookie: (name, token, options) => cookies.push({ name, token, options }),
  };

  try {
    for (const [role, durationDays] of [
      ["customer", 30],
      ["admin", 7],
    ]) {
      const token = createSessionToken("user-id", role);
      setSessionCookie(response, token, role);
      const payload = jwt.decode(token);
      const cookie = cookies.at(-1);

      assert.equal(payload.exp - payload.iat, durationDays * 24 * 60 * 60);
      assert.equal(cookie.name, sessionCookieName);
      assert.equal(cookie.options.maxAge, durationDays * 24 * 60 * 60 * 1000);
      assert.equal(cookie.options.httpOnly, true);
    }
  } finally {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  }
});
