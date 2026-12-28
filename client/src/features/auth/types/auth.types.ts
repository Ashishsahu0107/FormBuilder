export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
  sessionExpiresAt?: string;
  serverTime?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  refreshToken?: string;
  sessionExpiresAt?: string;
  serverTime?: string;
  user: AuthUser;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  password: string;
}

export interface SendOtpRequest {
  name: string;
  email: string;
  password: string;
}

export interface OtpDispatchResponse {
  email: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
}

export interface VerifyOtpRequest {
  email: string;
  otp: string;
}

export interface ResendOtpRequest {
  email: string;
}
