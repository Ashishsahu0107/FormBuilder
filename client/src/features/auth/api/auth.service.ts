import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  AuthResponse,
  AuthUser,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
} from "../types/auth.types";

export const authService = {
  me: (signal?: AbortSignal) =>
    api.get<ApiResponse<AuthUser>>("/auth/me", { signal }),

  login: (payload: LoginRequest) =>
    api.post<ApiResponse<AuthResponse>>("/auth/login", payload),

  register: (payload: RegisterRequest) =>
    api.post<ApiResponse<AuthResponse>>("/auth/register", payload),

  forgotPassword: (email: string) =>
    api.post<ApiResponse<{ resetToken: string }>>("/auth/forgot-password", {
      email,
    }),

  resetPassword: (payload: ResetPasswordRequest) =>
    api.post<ApiResponse<null>>("/auth/reset-password", payload),
};
