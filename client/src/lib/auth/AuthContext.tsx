/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useState,
  ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api/client";

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}
interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<{ resetToken: string }>;
  resetPassword: (
    email: string,
    otp: string,
    password: string,
  ) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean>(
    () => !!localStorage.getItem("token"),
  );

  const { data: user = null, isLoading } = useQuery<User | null>({
    queryKey: ["auth-me"],
    enabled: hasToken,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const res = await api.get("/auth/me", { signal });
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
    const res = await api.post("/auth/forgot-password", { email });
    return res.data.data;
  };

  const resetPassword = async (
    email: string,
    otp: string,
    password: string,
  ) => {
    await api.post("/auth/reset-password", { email, otp, password });
  };

  const login = async (email: string, password: string) => {
    const res = await api.post("/auth/login", { email, password });
    localStorage.setItem("token", res.data.data.token);
    queryClient.clear();
    setHasToken(true);
    queryClient.setQueryData(["auth-me"], res.data.data.user);
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await api.post("/auth/register", { name, email, password });
    localStorage.setItem("token", res.data.data.token);
    queryClient.clear();
    setHasToken(true);
    queryClient.setQueryData(["auth-me"], res.data.data.user);
  };

  const logout = () => {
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
