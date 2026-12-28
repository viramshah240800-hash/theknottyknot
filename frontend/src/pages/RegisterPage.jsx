import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function RegisterPage() {
  const { register, user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to="/" replace />;
  }

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const { confirmPassword, ...details } = form;
      await register(details);
      navigate("/login", {
        replace: true,
        state: {
          email: details.email,
          message: "Your account has been created. Please sign in to continue.",
          from: location.state?.from,
        },
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "We could not create your account. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="register-title">
        <aside className="auth-brand-panel">
          <img
            className="auth-brand-logo"
            src="/assets/the-knotty-knot-logo.jpg"
            alt="The Knotty Knot"
          />
          <p className="auth-brand-kicker">A handmade kind of happy</p>
          <h2>Little things,<br />made with love.</h2>
          <p className="auth-brand-description">
            Create your account and keep your favourite handmade finds close.
          </p>
          <svg className="auth-brand-stitch" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="34" />
            <circle cx="50" cy="50" r="23" />
            <path d="M28 52c9-18 35-18 44 0M38 58c7-10 17-10 24 0" />
          </svg>
        </aside>

        <div className="auth-content">
          <p className="auth-kicker">Join our handmade community</p>
          <h1 id="register-title">Create your account</h1>
          <p className="auth-intro">
            Save your details and make shopping for handmade gifts easier.
          </p>

          <form className="auth-form auth-register-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="register-name">Your name</label>
              <input
                id="register-name"
                name="name"
                type="text"
                autoComplete="name"
                minLength={2}
                maxLength={100}
                required
                value={form.name}
                onChange={updateField}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-email">Email address</label>
              <input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={form.email}
                onChange={updateField}
              />
            </div>

            <div className="auth-field auth-field-full">
              <label htmlFor="register-mobile">
                Mobile number <span>(optional)</span>
              </label>
              <input
                id="register-mobile"
                name="mobile"
                type="tel"
                autoComplete="tel"
                maxLength={20}
                value={form.mobile}
                onChange={updateField}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="register-password">Password</label>
              <input
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={form.password}
                onChange={updateField}
              />
              <p className="auth-field-hint">Use at least 8 characters.</p>
            </div>

            <div className="auth-field">
              <label htmlFor="register-confirm-password">Confirm password</label>
              <input
                id="register-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={form.confirmPassword}
                onChange={updateField}
              />
            </div>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button
              className="button button-primary auth-submit"
              type="submit"
              disabled={isSubmitting || isLoading}
            >
              {isSubmitting ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
