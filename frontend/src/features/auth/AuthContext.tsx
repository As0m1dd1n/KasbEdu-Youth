import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { apiFetch, setAccessToken } from "../../api/client";

export type Role =
  | "STUDENT"
  | "TEXNIKUM_OPERATOR"
  | "TEXNIKUM_ADMIN"
  | "REGION_VIEWER"
  | "AGENCY_ADMIN"
  | "SUPERADMIN";

export const STAFF_ROLES: Role[] = [
  "TEXNIKUM_OPERATOR",
  "TEXNIKUM_ADMIN",
  "REGION_VIEWER",
  "AGENCY_ADMIN",
  "SUPERADMIN",
];

export interface Me {
  id: number;
  login: string;
  role: Role;
  texnikum: number | null;
  region: number | null;
  must_change_password: boolean;
}

type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  user: Me | null;
  status: AuthStatus;
  login: (login: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const loadMe = useCallback(async () => {
    const me = await apiFetch<Me>("/me/");
    setUser(me);
    setStatus("authenticated");
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const response = await apiFetch<{ access: string }>("/auth/refresh/", {
          method: "POST",
          skipAuthRetry: true,
        });
        setAccessToken(response.access);
        await loadMe();
      } catch {
        setAccessToken(null);
        setUser(null);
        setStatus("anonymous");
      }
    })();
  }, [loadMe]);

  const login = useCallback(async (loginValue: string, password: string) => {
    const response = await apiFetch<{ access: string; user: Me }>("/auth/login/", {
      method: "POST",
      skipAuthRetry: true,
      body: JSON.stringify({ login: loginValue, password }),
    });
    setAccessToken(response.access);
    setUser(response.user);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout/", { method: "POST", skipAuthRetry: true });
    } catch {
      // Best-effort: even if the server call fails, drop local auth state.
    }
    setAccessToken(null);
    setUser(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo(
    () => ({ user, status, login, logout, refreshMe: loadMe }),
    [user, status, login, logout, loadMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
