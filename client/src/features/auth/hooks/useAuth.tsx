/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authService } from "../api/auth.service";
import type { AuthUser, OtpDispatchResponse } from "../types/auth.types";

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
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
  const [hasToken, setHasToken] = useState<boolean>(
    () => !!localStorage.getItem("token"),
  );

  const { data: user = null, isLoading } = useQuery<AuthUser | null>({
    queryKey: authQueryKeys.me,
    enabled: hasToken,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const res = await authService.me(signal);
        return res.data.data;
      } catch (err: any) {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          localStorage.removeItem("token");
          setHasToken(false);
        }
        return null;
      }
    },
  });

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

  const login = async (email: string, password: string) => {
    const res = await authService.login({ email, password });
    localStorage.setItem("token", res.data.data.token);
    queryClient.clear();
    setHasToken(true);
    queryClient.setQueryData(authQueryKeys.me, res.data.data.user);
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await authService.register({ name, email, password });
    localStorage.setItem("token", res.data.data.token);
    queryClient.clear();
    setHasToken(true);
    queryClient.setQueryData(authQueryKeys.me, res.data.data.user);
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
    localStorage.setItem("token", res.data.data.token);
    queryClient.clear();
    setHasToken(true);
    queryClient.setQueryData(authQueryKeys.me, res.data.data.user);
    return res.data.data.user;
  };

  const resendRegistrationOtp = async (email: string) => {
    const res = await authService.resendOtp({ email });
    return res.data.data;
  };

  const logout = () => {
    authService.logout().catch(() => {});
    localStorage.removeItem("token");
    setHasToken(false);
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: hasToken ? isLoading : false,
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
