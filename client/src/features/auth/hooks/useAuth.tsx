/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authService } from "../api/auth.service";
import type { AuthUser, OtpDispatchResponse } from "../types/auth.types";
import {
  getStoredRefreshToken,
  getStoredSessionExpiresAt,
  getStoredToken,
  onSessionStateChange,
  performLocalLogout,
  saveSessionTokens,
  SESSION_EXPIRES_AT_KEY,
  subscribeToAuthEvents,
  triggerSessionExpiration,
} from "../utils/sessionManager";

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  sessionExpiresAt: number | null;
  login: (email: string, password: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<{ resetToken: string }>;
  resetPassword: (
    email: string,
    otp: string,
    password: string,
  ) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  sendRegistrationOtp: (
    name: string,
    email: string,
    password: string,
  ) => Promise<OtpDispatchResponse>;
  verifyRegistrationOtp: (email: string, otp: string) => Promise<AuthUser>;
  resendRegistrationOtp: (email: string) => Promise<OtpDispatchResponse>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const authQueryKeys = {
  me: ["auth-me"] as const,
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean>(() => !!getStoredToken());
  const [sessionExpiresAt, setSessionExpiresAt] = useState<number | null>(() =>
    getStoredSessionExpiresAt(),
  );

  const syncFromStorage = useCallback(() => {
    setHasToken(!!getStoredToken());
    setSessionExpiresAt(getStoredSessionExpiresAt());
  }, []);

  useEffect(() => {
    return onSessionStateChange(syncFromStorage);
  }, [syncFromStorage]);

  // Multi-tab synchronization: handle logout, session expiration, login, and token rotation across tabs
  useEffect(() => {
    return subscribeToAuthEvents({
      onSessionExpired: (message) => {
        setHasToken(false);
        setSessionExpiresAt(null);
        triggerSessionExpiration({ message, broadcast: false });
      },
      onLogout: () => {
        setHasToken(false);
        setSessionExpiresAt(null);
        performLocalLogout({ broadcast: false, redirect: true });
      },
      onTokenRefreshed: () => {
        syncFromStorage();
      },
      onLogin: () => {
        syncFromStorage();
        queryClient.invalidateQueries({ queryKey: authQueryKeys.me });
      },
    });
  }, [queryClient, syncFromStorage]);

  const { data: user = null, isLoading } = useQuery<AuthUser | null>({
    queryKey: authQueryKeys.me,
    enabled: hasToken,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const res = await authService.me(signal);
        const userData = res.data.data;
        if (userData?.sessionExpiresAt) {
          localStorage.setItem(
            SESSION_EXPIRES_AT_KEY,
            userData.sessionExpiresAt,
          );
          const parsed = Date.parse(userData.sessionExpiresAt);
          if (Number.isFinite(parsed)) {
            setSessionExpiresAt(parsed);
          }
        }
        return userData;
      } catch (err: any) {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          setHasToken(false);
          setSessionExpiresAt(null);
        }
        return null;
      }
    },
  });

  // UI synchronization timer based on backend-issued sessionExpiresAt (never restarted on refresh)
  useEffect(() => {
    if (!hasToken || !sessionExpiresAt) return;

    const checkExpiry = () => {
      if (Date.now() >= sessionExpiresAt) {
        triggerSessionExpiration();
        return true;
      }
      return false;
    };

    if (checkExpiry()) return;

    const remainingMs = sessionExpiresAt - Date.now();
    // Cap timeout at max 32-bit signed int (~24.8 days); 24h is well within range
    const delay = Math.min(remainingMs, 2147483647);
    const timer = window.setTimeout(() => {
      checkExpiry();
    }, delay);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkExpiry();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, [hasToken, sessionExpiresAt]);

  const forgotPassword = async (email: string) => {
    const res = await authService.forgotPassword(email);
    return res.data.data;
  };

  const resetPassword = async (
    email: string,
    otp: string,
    password: string,
  ) => {
    await authService.resetPassword({ email, otp, password });
  };

  const applyAuthenticatedSession = (data: {
    token: string;
    refreshToken?: string;
    sessionExpiresAt?: string;
    user: AuthUser;
  }) => {
    queryClient.clear();
    saveSessionTokens({
      token: data.token,
      refreshToken: data.refreshToken,
      sessionExpiresAt: data.sessionExpiresAt,
      broadcastType: "LOGIN",
    });
    setHasToken(true);
    setSessionExpiresAt(
      data.sessionExpiresAt ? Date.parse(data.sessionExpiresAt) : null,
    );
    queryClient.setQueryData(authQueryKeys.me, data.user);
  };

  const login = async (email: string, password: string) => {
    const res = await authService.login({ email, password });
    applyAuthenticatedSession(res.data.data);
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await authService.register({ name, email, password });
    applyAuthenticatedSession(res.data.data);
  };

  const sendRegistrationOtp = async (
    name: string,
    email: string,
    password: string,
  ) => {
    const res = await authService.sendOtp({ name, email, password });
    return res.data.data;
  };

  const verifyRegistrationOtp = async (email: string, otp: string) => {
    const res = await authService.verifyOtp({ email, otp });
    applyAuthenticatedSession(res.data.data);
    return res.data.data.user;
  };

  const resendRegistrationOtp = async (email: string) => {
    const res = await authService.resendOtp({ email });
    return res.data.data;
  };

  const logout = () => {
    const refreshToken = getStoredRefreshToken() || undefined;
    authService.logout(refreshToken).catch(() => {});
    setHasToken(false);
    setSessionExpiresAt(null);
    performLocalLogout({ broadcast: true, redirect: false });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: hasToken ? isLoading : false,
        sessionExpiresAt,
        login,
        register,
        sendRegistrationOtp,
        verifyRegistrationOtp,
        resendRegistrationOtp,
        logout,
        forgotPassword,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
};
