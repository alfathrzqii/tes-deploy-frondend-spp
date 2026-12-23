import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let unauthorizedHandler: (() => void) | null = null;
let isRedirectingToLogin = false;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

const PUBLIC_PATHS = ["/login", "/cek-tagihan"];

// Response interceptor to handle session expiration or unauthorized requests globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = String(error.config?.url || "");
      const isAuthLifecycleRequest =
        requestUrl.includes("/auth/me") ||
        requestUrl.includes("/auth/login") ||
        requestUrl.includes("/auth/logout");

      if (!isAuthLifecycleRequest) {
        unauthorizedHandler?.();

        if (typeof window !== "undefined") {
          const currentPath = window.location.pathname;
          const isPublicPage = PUBLIC_PATHS.some((p) => currentPath.startsWith(p));

          if (!isPublicPage && !isRedirectingToLogin) {
            isRedirectingToLogin = true;
            const redirectTarget = `${window.location.pathname}${window.location.search}`;
            window.location.assign(`/login?redirect=${encodeURIComponent(redirectTarget)}`);
            window.setTimeout(() => {
              isRedirectingToLogin = false;
            }, 2000);
          }
        }
      }
    }
    return Promise.reject(error);
  }
);
