import { queryClient } from "@/shared/api/queryClient";

export const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Please login again.";
export const SESSION_EXPIRED_STORAGE_KEY = "session_expired_message";
export const TOKEN_KEY = "token";
export const REFRESH_TOKEN_KEY = "refreshToken";
export const SESSION_EXPIRES_AT_KEY = "sessionExpiresAt";
const AUTH_CHANNEL_NAME = "formflow_auth_channel";

export type AuthBroadcastEvent =
  | { type: "SESSION_EXPIRED"; message: string }
  | { type: "LOGOUT" }
  | {
      type: "TOKEN_REFRESHED";
      token: string;
      refreshToken?: string;
      sessionExpiresAt?: string;
    }
  | { type: "LOGIN"; sessionExpiresAt?: string };

let isSessionExpiredInProgress = false;
let authChannel: BroadcastChannel | null = null;
const sessionStateListeners = new Set<() => void>();

function getAuthChannel(): BroadcastChannel | null {
  if (typeof window === "undefined") return null;
  if (typeof BroadcastChannel === "undefined") return null;
  if (!authChannel) {
    authChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
  }
  return authChannel;
}

export function postAuthBroadcast(event: AuthBroadcastEvent): void {
  try {
    getAuthChannel()?.postMessage(event);
  } catch {
    // Ignore BroadcastChannel errors in restricted environments
  }
}

export function isSessionExpiredFlag(): boolean {
  return isSessionExpiredInProgress;
}

export function resetSessionExpiredFlag(): void {
  isSessionExpiredInProgress = false;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredSessionExpiresAt(): number | null {
  const raw = localStorage.getItem(SESSION_EXPIRES_AT_KEY);
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function saveSessionTokens(params: {
  token: string;
  refreshToken?: string;
  sessionExpiresAt?: string;
  broadcastType?: "LOGIN" | "TOKEN_REFRESHED";
}): void {
  resetSessionExpiredFlag();
  localStorage.setItem(TOKEN_KEY, params.token);
  if (params.refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, params.refreshToken);
  }
  if (params.sessionExpiresAt) {
    localStorage.setItem(SESSION_EXPIRES_AT_KEY, params.sessionExpiresAt);
  }
  sessionStorage.removeItem(SESSION_EXPIRED_STORAGE_KEY);

  if (params.broadcastType === "LOGIN") {
    postAuthBroadcast({
      type: "LOGIN",
      sessionExpiresAt: params.sessionExpiresAt,
    });
  } else if (params.broadcastType === "TOKEN_REFRESHED") {
    postAuthBroadcast({
      type: "TOKEN_REFRESHED",
      token: params.token,
      refreshToken: params.refreshToken,
      sessionExpiresAt: params.sessionExpiresAt,
    });
  }
  notifySessionStateListeners();
}

export function clearSessionStorage(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(SESSION_EXPIRES_AT_KEY);
}

export function consumeSessionExpiredMessage(): string | null {
  const msg = sessionStorage.getItem(SESSION_EXPIRED_STORAGE_KEY);
  if (msg) {
    sessionStorage.removeItem(SESSION_EXPIRED_STORAGE_KEY);
  }
  return msg;
}

export function isPublicOrAuthPath(path: string): boolean {
  return (
    path === "/login" ||
    path === "/register" ||
    path === "/verify-otp" ||
    path === "/forgot-password" ||
    path === "/" ||
    path === "/demo" ||
    (path.startsWith("/forms/") &&
      !path.endsWith("/builder") &&
      !path.endsWith("/design") &&
      !path.endsWith("/preview") &&
      !path.endsWith("/print-designer") &&
      !path.includes("/submissions")) ||
    path.startsWith("/f/")
  );
}

export function onSessionStateChange(listener: () => void): () => void {
  sessionStateListeners.add(listener);
  return () => {
    sessionStateListeners.delete(listener);
  };
}

function notifySessionStateListeners(): void {
  for (const listener of sessionStateListeners) {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  }
}

export function triggerSessionExpiration(options?: {
  message?: string;
  broadcast?: boolean;
  redirect?: boolean;
}): void {
  if (isSessionExpiredInProgress) return;
  isSessionExpiredInProgress = true;

  const message = options?.message || SESSION_EXPIRED_MESSAGE;

  clearSessionStorage();
  sessionStorage.setItem(SESSION_EXPIRED_STORAGE_KEY, message);

  queryClient.cancelQueries().catch(() => {});
  queryClient.clear();

  if (options?.broadcast !== false) {
    postAuthBroadcast({ type: "SESSION_EXPIRED", message });
  }

  notifySessionStateListeners();

  if (options?.redirect !== false && typeof window !== "undefined") {
    const path = window.location.pathname;
    if (!isPublicOrAuthPath(path)) {
      window.location.replace("/login");
    }
  }
}

export function performLocalLogout(options?: {
  broadcast?: boolean;
  redirect?: boolean;
}): void {
  clearSessionStorage();
  sessionStorage.removeItem(SESSION_EXPIRED_STORAGE_KEY);
  queryClient.cancelQueries().catch(() => {});
  queryClient.clear();

  if (options?.broadcast !== false) {
    postAuthBroadcast({ type: "LOGOUT" });
  }

  notifySessionStateListeners();

  if (options?.redirect && typeof window !== "undefined") {
    const path = window.location.pathname;
    if (!isPublicOrAuthPath(path)) {
      window.location.replace("/login");
    }
  }
}

export function subscribeToAuthEvents(handlers: {
  onSessionExpired: (message: string) => void;
  onLogout: () => void;
  onTokenRefreshed: () => void;
  onLogin: () => void;
}): () => void {
  const channel = getAuthChannel();
  const handleChannelMessage = (event: MessageEvent<AuthBroadcastEvent>) => {
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "SESSION_EXPIRED") {
      handlers.onSessionExpired(data.message || SESSION_EXPIRED_MESSAGE);
    } else if (data.type === "LOGOUT") {
      handlers.onLogout();
    } else if (data.type === "TOKEN_REFRESHED") {
      handlers.onTokenRefreshed();
    } else if (data.type === "LOGIN") {
      handlers.onLogin();
    }
  };

  const handleStorageEvent = (event: StorageEvent) => {
    if (event.key === TOKEN_KEY) {
      if (!event.newValue && event.oldValue) {
        // Another tab cleared token
        const expiredMsg = sessionStorage.getItem(SESSION_EXPIRED_STORAGE_KEY);
        if (expiredMsg) {
          handlers.onSessionExpired(expiredMsg);
        } else {
          handlers.onLogout();
        }
      } else if (event.newValue && !event.oldValue) {
        handlers.onLogin();
      } else if (event.newValue && event.oldValue && event.newValue !== event.oldValue) {
        handlers.onTokenRefreshed();
      }
    }
  };

  channel?.addEventListener("message", handleChannelMessage);
  window.addEventListener("storage", handleStorageEvent);

  return () => {
    channel?.removeEventListener("message", handleChannelMessage);
    window.removeEventListener("storage", handleStorageEvent);
  };
}
