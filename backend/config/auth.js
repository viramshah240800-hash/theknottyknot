import jwt from "jsonwebtoken";

export const sessionCookieName = "knotty_knot_session";

const adminSessionDurationMs = 7 * 24 * 60 * 60 * 1000;
const customerSessionDurationMs = 30 * 24 * 60 * 60 * 1000;

function getSessionDuration(role) {
  return role === "customer"
    ? customerSessionDurationMs
    : adminSessionDurationMs;
}

export function validateAuthConfig() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_SECRET must be set in backend/.env and contain at least 32 characters.",
    );
  }
}

export function createSessionToken(userId, role) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: Math.floor(getSessionDuration(role) / 1000),
    algorithm: "HS256",
  });
}

export function setSessionCookie(response, token, role) {
  response.cookie(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: getSessionDuration(role),
  });
}

export function clearSessionCookie(response) {
  response.clearCookie(sessionCookieName, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}
