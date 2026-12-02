"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api, errorMessage } from "./api";

interface User {
  id: string;
  email: string;
  createdAt: string;
}

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  error: string;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = window.localStorage.getItem("optionlens_token");
    if (!token) {
      setReady(true);
      return;
    }
    api
      .get<User>("/users/me")
      .then((response) => setUser(response.data))
      .catch(() => window.localStorage.removeItem("optionlens_token"))
      .finally(() => setReady(true));
  }, []);

  const authenticate = useCallback(async (path: string, email: string, password: string) => {
    setError("");
    try {
      const response = await api.post<{ accessToken: string }>(path, { email, password });
      window.localStorage.setItem("optionlens_token", response.data.accessToken);
      const me = await api.get<User>("/users/me");
      setUser(me.data);
    } catch (cause) {
      setError(errorMessage(cause));
      throw cause;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      error,
      login: (email, password) => authenticate("/auth/login", email, password),
      register: (email, password) => authenticate("/auth/register", email, password),
      logout: () => {
        window.localStorage.removeItem("optionlens_token");
        setUser(null);
      },
    }),
    [user, ready, error, authenticate],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
