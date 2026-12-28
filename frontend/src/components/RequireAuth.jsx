import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export function AuthLoadingScreen() {
  return (
    <main
      className="auth-page auth-loading-screen"
      role="status"
      aria-label="Loading your page"
    >
      <span className="auth-loading-spinner" aria-hidden="true" />
    </main>
  );
}

export default function RequireAuth({ children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          message: "Please sign in to continue.",
        }}
      />
    );
  }

  return children;
}
