import axios, { type AxiosRequestConfig } from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export function createRefreshCoordinator(refreshFn: () => Promise<void>) {
  let inflight: Promise<void> | null = null;

  return () => {
    if (!inflight) {
      inflight = refreshFn().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}

const refreshSessionOnce = createRefreshCoordinator(async () => {
  await refreshClient.post("/auth/refresh");
});

let unauthorizedHandler: (() => void) | null = null;
let isRedirectingToLogin = false;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

const PUBLIC_PATHS = ["/login", "/cek-tagihan"];

interface RetriableRequestConfig extends AxiosRequestConfig {
  _retry?: boolean;
}

function handleSessionExpired(isAuthMeRequest: boolean) {
  unauthorizedHandler?.();

  if (isAuthMeRequest || typeof window === "undefined") {
    return;
  }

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

export function appendRequestIdToServerError(
  message: string,
  requestId: string | undefined | null
): string {
  const cleanId = requestId?.trim();
  if (!cleanId) {
    return message;
  }
  const shortRef = cleanId.slice(0, 12);
  if (message.includes(shortRef)) {
    return message;
  }
  return `${message} (Ref: ${shortRef})`;
}

// Response interceptor: silent single-flight refresh on 401 and attach requestId on 5xx errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;

    if (error.response?.status >= 500) {
      const responseData = error.response?.data;
      const headerRequestId =
        error.response?.headers?.["x-request-id"] ||
        error.response?.headers?.["X-Request-Id"];
      const requestId =
        (typeof responseData?.requestId === "string" && responseData.requestId) ||
        (typeof headerRequestId === "string" ? headerRequestId : undefined);

      if (responseData && typeof responseData === "object" && requestId) {
        const baseMsg =
          typeof responseData.message === "string" && responseData.message.trim()
            ? responseData.message
            : "Terjadi kesalahan internal pada server";
        responseData.message = appendRequestIdToServerError(baseMsg, requestId);
      }
    }

    if (error.response?.status === 401 && originalRequest) {
      const requestUrl = String(originalRequest.url || "");
      const isNoRefreshAuthEndpoint =
        requestUrl.includes("/auth/login") ||
        requestUrl.includes("/auth/logout") ||
        requestUrl.includes("/auth/refresh") ||
        requestUrl.includes("/auth/change-password");

      if (!isNoRefreshAuthEndpoint && !originalRequest._retry) {
        originalRequest._retry = true;
        try {
          await refreshSessionOnce();
          return api(originalRequest);
        } catch {
          handleSessionExpired(requestUrl.includes("/auth/me"));
          return Promise.reject(error);
        }
      }

      if (!isNoRefreshAuthEndpoint) {
        handleSessionExpired(requestUrl.includes("/auth/me"));
      }
    }

    return Promise.reject(error);
  }
);
