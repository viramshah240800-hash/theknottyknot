import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    api
      .get("/auth/me", { signal: controller.signal })
      .then(({ data }) => {
        setUser(data.user);
        setAuthError("");
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setUser(null);
          if (error.response?.status !== 401) {
            setAuthError(
              "Your sign-in status could not be checked. Make sure the backend is up to date.",
            );
          }
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  async function login(credentials) {
    const { data } = await api.post("/auth/login", credentials);
    setUser(data.user);
    setAuthError("");
    return data.user;
  }

  async function register(details) {
    const { data } = await api.post("/auth/register", details);
    return data.user;
  }

  async function updateProfile(details) {
    const { data } = await api.put("/auth/profile", details);
    setUser(data.user);
    setAuthError("");
    return data.user;
  }

  async function logout() {
    await api.post("/auth/logout");
    setUser(null);
    setAuthError("");
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        authError,
        login,
        register,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);

  if (!auth) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return auth;
}
