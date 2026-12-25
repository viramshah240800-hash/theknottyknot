import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function RequireAdmin({ children }) {
  const { user } = useAuth();

  if (user?.role !== "admin") {
    return (
      <main className="auth-page">
        <section className="account-card" role="alert">
          <p className="auth-kicker">Administrator access only</p>
          <h1>This page is not available to your account.</h1>
          <p className="account-note">
            Sign in with an administrator account to manage the shop.
          </p>
          <Link className="button button-primary" to="/">
            Return to the shop
          </Link>
        </section>
      </main>
    );
  }

  return children;
}
