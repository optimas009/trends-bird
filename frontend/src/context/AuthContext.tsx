import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  getAccessToken,
  readCsrfToken,
  refreshAccessToken,
  setAccessToken,
  setSessionLostHandler,
  storeCsrfToken,
} from "../lib/api";
import type { ApiEnvelope, SessionUser } from "../lib/types";

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    storeCsrfToken(null);
    setUser(null);
  }, []);

  const loadSession = useCallback(async () => {
    const response =
      await api.get<ApiEnvelope<{ user: SessionUser }>>("/auth/session");
    setUser(response.data.data.user);
  }, []);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      if (getAccessToken()) {
        await loadSession();
      } else if (readCsrfToken()) {
        await refreshAccessToken();
        await loadSession();
      }
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession, loadSession]);

  useEffect(() => {
    setSessionLostHandler(clearSession);
    void bootstrap();
    return () => setSessionLostHandler(null);
  }, [bootstrap, clearSession]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<
      ApiEnvelope<{ user: SessionUser; accessToken: string; csrfToken: string }>
    >("/auth/login", { email, password });
    setAccessToken(response.data.data.accessToken);
    storeCsrfToken(response.data.data.csrfToken);
    setUser(response.data.data.user);
  }, []);

  const logout = useCallback(async () => {
    const csrfToken = readCsrfToken();
    try {
      await api.post("/auth/logout", undefined, {
        headers: csrfToken ? { "X-CSRF-Token": csrfToken } : undefined,
      });
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    await loadSession();
  }, [loadSession]);

  const can = useCallback(
    (permission: string) => Boolean(user?.permissions.includes(permission)),
    [user],
  );
  const value = useMemo(
    () => ({ user, loading, login, logout, refreshUser, can }),
    [user, loading, login, logout, refreshUser, can],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
