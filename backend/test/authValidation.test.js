import assert from "node:assert/strict";
import test from "node:test";
import {
  validateLoginInput,
  validateProfileInput,
  validateRegistrationInput,
} from "../utils/authValidation.js";

test("registration validation accepts customer details", () => {
  assert.equal(
    validateRegistrationInput({
      name: "Knotty Customer",
      email: "customer@example.test",
      password: "my-safe-password",
      mobile: "+919876543210",
    }),
    null,
  );
});

test("registration validation rejects invalid fields and oversized bcrypt input", () => {
  assert.match(
    validateRegistrationInput({
      name: "A",
      email: "not-an-email",
      password: "short",
    }),
    /Name must be/,
  );

  assert.match(
    validateRegistrationInput({
      name: "Valid Name",
      email: "customer@example.test",
      password: "a".repeat(73),
    }),
    /72 bytes/,
  );
});

test("login validation requires an email and password", () => {
  assert.equal(
    validateLoginInput({
      email: "customer@example.test",
      password: "my-safe-password",
    }),
    null,
  );
  assert.match(validateLoginInput({ email: "bad", password: "" }), /valid email/);
});

test("profile validation accepts editable customer name and optional mobile", () => {
  assert.equal(
    validateProfileInput({ name: "Knotty Customer", mobile: "" }),
    null,
  );
  assert.equal(
    validateProfileInput({ name: "Updated Name", mobile: "+919876543210" }),
    null,
  );
  assert.equal(
    validateProfileInput({
      name: "Updated Name",
      mobile: "",
      email: "updated@example.test",
      currentPassword: "current-password",
    }),
    null,
  );
});

test("profile validation rejects short names and oversized mobile numbers", () => {
  assert.match(
    validateProfileInput({ name: "A", mobile: "" }),
    /Name must be/,
  );
  assert.match(
    validateProfileInput({ name: "Valid Name", mobile: "1".repeat(21) }),
    /20 characters or fewer/,
  );
  assert.match(
    validateProfileInput({
      name: "Valid Name",
      mobile: "",
      email: "not-an-email",
    }),
    /valid email address/,
  );
});
