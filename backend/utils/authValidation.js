const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistrationInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Provide your registration details.";
  }

  const { name, email, password, mobile } = input;

  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
    return "Name must be between 2 and 100 characters.";
  }

  if (
    typeof email !== "string" ||
    email.trim().length > 254 ||
    !emailPattern.test(email.trim())
  ) {
    return "Enter a valid email address.";
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return "Password must be at least 8 characters and no more than 72 bytes.";
  }

  if (
    mobile !== undefined &&
    (typeof mobile !== "string" ||
      mobile.trim().length > 20 ||
      /[\u0000-\u001f]/.test(mobile))
  ) {
    return "Mobile number must be 20 characters or fewer.";
  }

  return null;
}

export function validateLoginInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Enter your email and password.";
  }

  const { email, password } = input;

  if (
    typeof email !== "string" ||
    email.trim().length > 254 ||
    !emailPattern.test(email.trim()) ||
    typeof password !== "string" ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return "Enter a valid email address and password.";
  }

  return null;
}

export function validateProfileInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Provide your profile details.";
  }

  const { name, mobile, email, currentPassword } = input;
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 100
  ) {
    return "Name must be between 2 and 100 characters.";
  }

  if (
    typeof mobile !== "string" ||
    mobile.trim().length > 20 ||
    /[\u0000-\u001f]/.test(mobile)
  ) {
    return "Mobile number must be 20 characters or fewer.";
  }

  if (
    email !== undefined &&
    (typeof email !== "string" ||
      email.trim().length > 254 ||
      !emailPattern.test(email.trim()))
  ) {
    return "Enter a valid email address.";
  }

  if (
    currentPassword !== undefined &&
    (typeof currentPassword !== "string" ||
      Buffer.byteLength(currentPassword, "utf8") > 72)
  ) {
    return "Current password is invalid.";
  }

  return null;
}
