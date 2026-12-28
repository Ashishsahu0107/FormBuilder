import api from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types/api.types";
import type {
  AuthResponse,
  AuthUser,
  LoginRequest,
  OtpDispatchResponse,
  RegisterRequest,
  ResendOtpRequest,
  ResetPasswordRequest,
  SendOtpRequest,
  VerifyOtpRequest,
} from "../types/auth.types";

export const authService = {
  me: (signal?: AbortSignal) =>
    api.get<ApiResponse<AuthUser>>("/auth/me", { signal }),

  login: (payload: LoginRequest) =>
    api.post<ApiResponse<AuthResponse>>("/auth/login", payload),

  register: (payload: RegisterRequest) =>
    api.post<ApiResponse<AuthResponse>>("/auth/register", payload),

  sendOtp: (payload: SendOtpRequest) =>
    api.post<ApiResponse<OtpDispatchResponse>>("/auth/send-otp", payload),

  verifyOtp: (payload: VerifyOtpRequest) =>
    api.post<ApiResponse<AuthResponse>>("/auth/verify-otp", payload),

  resendOtp: (payload: ResendOtpRequest) =>
    api.post<ApiResponse<OtpDispatchResponse>>("/auth/resend-otp", payload),

  logout: (refreshToken?: string) =>
    api.post<ApiResponse<null>>("/auth/logout", { refreshToken }),

  refresh: (refreshToken?: string) =>
    api.post<ApiResponse<AuthResponse>>("/auth/refresh", { refreshToken }),

  forgotPassword: (email: string) =>
    api.post<ApiResponse<{ resetToken: string }>>("/auth/forgot-password", {
      email,
    }),

  resetPassword: (payload: ResetPasswordRequest) =>
    api.post<ApiResponse<null>>("/auth/reset-password", payload),
};
