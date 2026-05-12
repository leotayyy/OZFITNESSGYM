import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, saveToken, getToken, clearToken } from "./api";

export type UserInfo = {
  username: string;
  full_name?: string;
  role: "admin" | "client";
  membership_status?: string;
  membership_expiration_date?: string | null;
  membership_type?: string;
};

type AuthState = {
  loading: boolean;
  user: UserInfo | null;
  signIn: (username: string, password: string) => Promise<UserInfo>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserInfo | null>(null);

  const fetchMe = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) {
        setUser(null);
        return;
      }
      const { data } = await api.get("/auth/me");
      setUser({
        username: data.username,
        full_name: data.full_name,
        role: data.role,
        membership_status: data.membership_status,
        membership_expiration_date: data.membership_expiration_date,
        membership_type: data.membership_type,
      });
    } catch {
      await clearToken();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await fetchMe();
      setLoading(false);
    })();
  }, [fetchMe]);

  const signIn = async (username: string, password: string) => {
    const { data } = await api.post("/auth/login", { username, password });
    await saveToken(data.access_token);
    const u: UserInfo = {
      username: data.username,
      full_name: data.full_name,
      role: data.role,
      membership_status: data.membership_status,
      membership_expiration_date: data.membership_expiration_date,
    };
    setUser(u);
    return u;
  };

  const signOut = async () => {
    await clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ loading, user, signIn, signOut, refresh: fetchMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
