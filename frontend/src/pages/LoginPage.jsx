import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function LoginPage() {
  const { login, user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/"} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const signedInUser = await login({ email, password });
      const returnLocation = location.state?.from;
      const returnPath = returnLocation?.pathname
        ? [
            returnLocation.pathname,
            returnLocation.search || "",
            returnLocation.hash || "",
          ].join("")
        : "/";
      navigate(
        signedInUser.role === "admin" ? "/admin" : returnPath,
        { replace: true },
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "We could not sign you in. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <aside className="auth-brand-panel">
          <img
            className="auth-brand-logo"
            src="/assets/the-knotty-knot-logo.jpg"
            alt="The Knotty Knot"
          />
          <p className="auth-brand-kicker">A handmade kind of happy</p>
          <h2>Little things,<br />made with love.</h2>
          <p className="auth-brand-description">
            Find thoughtful crochet keepsakes made to bring a little joy.
          </p>
          <svg className="auth-brand-stitch" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="34" />
            <circle cx="50" cy="50" r="23" />
            <path d="M28 52c9-18 35-18 44 0M38 58c7-10 17-10 24 0" />
          </svg>
        </aside>

        <div className="auth-content">
          <p className="auth-kicker">Welcome back</p>
          <h1 id="login-title">Sign in</h1>
          <p className="auth-intro">
            Sign in to your Knotty Knot account to continue.
          </p>

          {location.state?.message && (
            <p className="admin-notice" role="status">
              {location.state.message}
            </p>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field auth-field-full">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="auth-field auth-field-full">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                minLength={8}
                maxLength={72}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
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
              {isSubmitting ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="auth-switch">
            New to The Knotty Knot?{" "}
            <Link to="/register" state={location.state}>
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
