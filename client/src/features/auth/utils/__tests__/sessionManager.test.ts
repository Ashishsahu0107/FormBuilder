import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  clearSessionStorage,
  consumeSessionExpiredMessage,
  getStoredRefreshToken,
  getStoredSessionExpiresAt,
  getStoredToken,
  isSessionExpiredFlag,
  resetSessionExpiredFlag,
  saveSessionTokens,
  SESSION_EXPIRED_MESSAGE,
  subscribeToAuthEvents,
  triggerSessionExpiration,
} from "../sessionManager";
import { queryClient } from "@/shared/api/queryClient";

function createStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe("sessionManager", () => {
  let replaceSpy: ReturnType<typeof vi.fn>;
  let windowListeners: Map<string, Set<(e: any) => void>>;

  beforeEach(() => {
    resetSessionExpiredFlag();
    windowListeners = new Map();
    replaceSpy = vi.fn();

    vi.stubGlobal("localStorage", createStorageMock());
    vi.stubGlobal("sessionStorage", createStorageMock());
    vi.stubGlobal("window", {
      location: { pathname: "/dashboard", replace: replaceSpy },
      addEventListener: (type: string, cb: (e: any) => void) => {
        if (!windowListeners.has(type)) windowListeners.set(type, new Set());
        windowListeners.get(type)!.add(cb);
      },
      removeEventListener: (type: string, cb: (e: any) => void) => {
        windowListeners.get(type)?.delete(cb);
      },
    });
  });

  it("persists sessionExpiresAt across simulated browser refreshes without resetting", () => {
    const fixedExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    saveSessionTokens({
      token: "access-1",
      refreshToken: "refresh-1",
      sessionExpiresAt: fixedExpiry,
    });

    expect(getStoredToken()).toBe("access-1");
    expect(getStoredRefreshToken()).toBe("refresh-1");
    expect(getStoredSessionExpiresAt()).toBe(Date.parse(fixedExpiry));
  });

  it("handles concurrent expiration triggers only once and clears cached data", () => {
    saveSessionTokens({
      token: "access-1",
      refreshToken: "refresh-1",
      sessionExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    queryClient.setQueryData(["auth-me"], { id: "u1", email: "a@b.com" });
    const clearSpy = vi.spyOn(queryClient, "clear");

    // Simulate multiple concurrent 401 responses calling triggerSessionExpiration
    triggerSessionExpiration();
    triggerSessionExpiration();
    triggerSessionExpiration();

    expect(isSessionExpiredFlag()).toBe(true);
    expect(getStoredToken()).toBeNull();
    expect(getStoredRefreshToken()).toBeNull();
    expect(getStoredSessionExpiresAt()).toBeNull();
    expect(queryClient.getQueryData(["auth-me"])).toBeUndefined();
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(replaceSpy).toHaveBeenCalledWith("/login");
    expect(consumeSessionExpiredMessage()).toBe(SESSION_EXPIRED_MESSAGE);
    // Consumed once
    expect(consumeSessionExpiredMessage()).toBeNull();
  });

  it("synchronizes logout and session expiration across browser tabs via storage events", () => {
    const onSessionExpired = vi.fn();
    const onLogout = vi.fn();
    const onTokenRefreshed = vi.fn();
    const onLogin = vi.fn();

    const unsubscribe = subscribeToAuthEvents({
      onSessionExpired,
      onLogout,
      onTokenRefreshed,
      onLogin,
    });

    // Simulate another tab logging out (token removed from localStorage)
    const storageListeners = windowListeners.get("storage") || new Set();
    for (const listener of storageListeners) {
      listener({ key: "token", oldValue: "access-1", newValue: null });
    }
    expect(onLogout).toHaveBeenCalledTimes(1);

    // Simulate another tab expiring session
    sessionStorage.setItem("session_expired_message", SESSION_EXPIRED_MESSAGE);
    for (const listener of storageListeners) {
      listener({ key: "token", oldValue: "access-1", newValue: null });
    }
    expect(onSessionExpired).toHaveBeenCalledWith(SESSION_EXPIRED_MESSAGE);

    unsubscribe();
    clearSessionStorage();
  });
});
