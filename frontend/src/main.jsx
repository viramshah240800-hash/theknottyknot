import React from "react";
import ReactDOM from "react-dom/client";
import "./css/global.css";
import App from "./App.jsx";

function inlineValidationMessage(input) {
  if (input.validity.valueMissing) {
    return input.dataset.requiredMessage || "This field is required.";
  }
  if (input.validity.typeMismatch) {
    return input.type === "email"
      ? "Enter a valid email address."
      : "Enter a valid value.";
  }
  if (input.validity.tooShort) {
    return `Use at least ${input.minLength} characters.`;
  }
  if (input.validity.patternMismatch) {
    return "Use the requested format.";
  }
  return "Please check this field.";
}

function installInlineValidation() {
  const errorElements = new WeakMap();

  document.addEventListener(
    "invalid",
    (event) => {
      event.preventDefault();
      const input = event.target;
      if (!(input instanceof HTMLInputElement) &&
          !(input instanceof HTMLTextAreaElement) &&
          !(input instanceof HTMLSelectElement)) {
        return;
      }

      input.setAttribute("aria-invalid", "true");
      let error = errorElements.get(input);
      if (!error) {
        error = document.createElement("span");
        error.className = "field-inline-error";
        error.id = `${input.id || input.name || "field"}-inline-error`;
        errorElements.set(input, error);
        input.insertAdjacentElement("afterend", error);
      }
      error.textContent = inlineValidationMessage(input);
      input.setAttribute("aria-describedby", error.id);
    },
    true,
  );

  document.addEventListener(
    "input",
    (event) => {
      const input = event.target;
      const error = errorElements.get(input);
      if (!error) return;
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
      error.remove();
      errorElements.delete(input);
    },
    true,
  );
}

installInlineValidation();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
