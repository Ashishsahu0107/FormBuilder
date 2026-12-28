import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";
import {
  getStoredRefreshToken,
  getStoredToken,
  isPublicOrAuthPath,
  isSessionExpiredFlag,
  saveSessionTokens,
  triggerSessionExpiration,
} from "@/features/auth/utils/sessionManager";

const PUBLIC_API_PREFIXES = [
  "/auth/login",
  "/auth/register",
  "/auth/send-otp",
  "/auth/verify-otp",
  "/auth/resend-otp",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/refresh",
  "/public/",
];

function isPublicApiUrl(url?: string): boolean {
  if (!url) return false;
  return PUBLIC_API_PREFIXES.some((prefix) => url.startsWith(prefix));
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  validateStatus: (status) => (status >= 200 && status < 300) || status === 304,
});

// Single-flight refresh promise so concurrent 401s only trigger one refresh request
let refreshInFlight: Promise<string | null> | null = null;

async function performTokenRefresh(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const refreshToken = getStoredRefreshToken();
  refreshInFlight = (async () => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL || "/api"}/auth/refresh`,
        { refreshToken: refreshToken || undefined },
        {
          headers: { "Content-Type": "application/json" },
          withCredentials: true,
        },
      );
      const data = response.data?.data;
      if (data?.token) {
        saveSessionTokens({
          token: data.token,
          refreshToken: data.refreshToken,
          sessionExpiresAt: data.sessionExpiresAt,
          broadcastType: "TOKEN_REFRESHED",
        });
        return data.token as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

// Request interceptor — attach JWT token & block authenticated requests if session expired
api.interceptors.request.use((config) => {
  const url = config.url || "";
  if (isSessionExpiredFlag() && !isPublicApiUrl(url)) {
    return Promise.reject(new axios.CanceledError("Session expired"));
  }

  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// In-flight GET request deduplication to prevent duplicate concurrent network calls
const inFlightGets = new Map<string, Promise<AxiosResponse<any>>>();
const rawGet = api.get.bind(api);

api.get = function deduplicatedGet<T = any, R = AxiosResponse<T>, D = any>(
  url: string,
  config?: AxiosRequestConfig<D>,
): Promise<R> {
  // Skip deduplication for blob/stream downloads or requests with custom AbortSignal
  if (config?.responseType === "blob" || config?.signal) {
    return rawGet<T, R, D>(url, config) as unknown as Promise<R>;
  }
  const key = `${url}::${JSON.stringify(config?.params || {})}`;
  const existing = inFlightGets.get(key);
  if (existing) {
    return existing as unknown as Promise<R>;
  }
  const promise = (rawGet<T, R, D>(url, config) as Promise<any>).finally(() => {
    inFlightGets.delete(key);
  });
  inFlightGets.set(key, promise);
  return promise as unknown as Promise<R>;
};

// Response interceptor — handle 401 token refresh & single-flight session expiration
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as
      | (AxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (error.response?.status === 401 && originalRequest) {
      const requestUrl = originalRequest.url || "";
      const errorCode = error.response?.data?.code as string | undefined;

      // Never intercept login/register/OTP/public auth endpoints
      if (isPublicApiUrl(requestUrl) && requestUrl !== "/auth/refresh") {
        return Promise.reject(error);
      }

      // Attempt single-flight refresh if short-lived access token expired (and session itself hasn't)
      if (
        errorCode === "TOKEN_EXPIRED" &&
        !originalRequest._retry &&
        !isSessionExpiredFlag() &&
        getStoredRefreshToken()
      ) {
        originalRequest._retry = true;
        const newToken = await performTokenRefresh();
        if (newToken) {
          originalRequest.headers = {
            ...(originalRequest.headers || {}),
            Authorization: `Bearer ${newToken}`,
          };
          return api.request(originalRequest);
        }
      }

      const path =
        typeof window !== "undefined" ? window.location.pathname : "";
      if (!isPublicOrAuthPath(path) || errorCode === "SESSION_EXPIRED") {
        inFlightGets.clear();
        triggerSessionExpiration({
          message:
            error.response?.data?.message ||
            "Your session has expired. Please login again.",
        });
      }
    }
    return Promise.reject(error);
  },
);

export default api;
