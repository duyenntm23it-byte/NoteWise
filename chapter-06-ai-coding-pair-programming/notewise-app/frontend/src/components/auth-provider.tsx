"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const GUEST_KEY = "notewise_guest";
const GUEST_SAVE_KEY = "notewise_save_guest";

export function getGuestToken() {
  return typeof window === "undefined" ? null : sessionStorage.getItem(GUEST_KEY);
}

let guestRequest: Promise<void> | null = null;

export function startGuest() {
  if (getGuestToken()) return Promise.resolve();
  guestRequest ??= fetch(`${API_BASE_URL}/api/v1/auth/guest`, { method: "POST" })
    .then(async (response) => {
      if (!response.ok) throw new Error("Không thể mở phiên khách.");
      const payload: unknown = await response.json();
      if (!isTokenResponse(payload)) throw new Error("Không thể mở phiên khách.");
      sessionStorage.setItem(GUEST_KEY, payload.access_token);
    }).finally(() => { guestRequest = null; });
  return guestRequest;
}

export function clearGuest() {
  sessionStorage.removeItem(GUEST_KEY);
  sessionStorage.removeItem(GUEST_SAVE_KEY);
}

export function requestGuestSave() {
  sessionStorage.setItem(GUEST_SAVE_KEY, "1");
}

export function afterLoginHref() {
  return getGuestToken() && sessionStorage.getItem(GUEST_SAVE_KEY) ? "/dashboard/save" : "/";
}

const TOKEN_STORAGE_KEY = "notewise_access_token";

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? getGuestToken();
}

export interface AuthUser {
  id: string;
  email: string;
}

interface TokenResponse {
  access_token: string;
  token_type: "bearer";
  user?: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  sessionError: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isAuthUser(value: unknown): value is AuthUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "email" in value &&
    typeof value.email === "string"
  );
}

function isTokenResponse(value: unknown): value is TokenResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "access_token" in value &&
    typeof value.access_token === "string" &&
    "token_type" in value &&
    value.token_type === "bearer"
  );
}

function responseError(payload: unknown): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "detail" in payload &&
    typeof payload.detail === "string"
  ) {
    if (payload.detail === "Incorrect email or password") return "Email hoặc mật khẩu không đúng.";
    if (payload.detail === "An account with this email already exists") return "Email này đã được đăng ký.";
    if (payload.detail === "Invalid or expired access token") return "Phiên đã hết hạn. Hãy đăng nhập lại.";
    return "Không thể xác thực tài khoản. Hãy thử lại.";
  }
  return "Không thể thực hiện yêu cầu. Hãy thử lại.";
}

async function readJson(response: Response): Promise<unknown> {
  return response.json();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      const token = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401) {
          window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          return;
        }
        const payload = await readJson(response);
        if (!response.ok) {
          throw new Error(responseError(payload));
        }
        if (!isAuthUser(payload)) {
          throw new Error("Phản hồi hồ sơ không hợp lệ.");
        }
        if (!cancelled) {
          setUser(payload);
          setSessionError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setSessionError(
            error instanceof Error ? error.message : "Không thể khôi phục phiên đăng nhập.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function requestAuth(
    endpoint: "register" | "token",
    email: string,
    password: string,
  ) {
    const isRegistration = endpoint === "register";
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": isRegistration
          ? "application/json"
          : "application/x-www-form-urlencoded",
      },
      body: isRegistration
        ? JSON.stringify({ email, password })
        : new URLSearchParams({ username: email, password }).toString(),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      throw new Error(responseError(payload));
    }
    if (!isTokenResponse(payload)) {
      throw new Error("Phản hồi xác thực không hợp lệ.");
    }
    return payload;
  }

  async function login(email: string, password: string) {
    const payload = await requestAuth("token", email, password);
    let authenticatedUser = payload.user;
    if (!isAuthUser(authenticatedUser)) {
      const profileResponse = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${payload.access_token}` },
      });
      const profilePayload = await readJson(profileResponse);
      if (!profileResponse.ok) {
        throw new Error(responseError(profilePayload));
      }
      if (!isAuthUser(profilePayload)) {
        throw new Error("Phản hồi hồ sơ không hợp lệ.");
      }
      authenticatedUser = profilePayload;
    }

    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, payload.access_token);
    setUser(authenticatedUser);
    setSessionError(null);
  }

  async function register(email: string, password: string) {
    await requestAuth("register", email, password);
  }

  function logout() {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    setSessionError(null);
    router.replace("/login");
  }

  const value = useMemo(
    () => ({ user, isLoading, sessionError, login, register, logout }),
    [user, isLoading, sessionError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
