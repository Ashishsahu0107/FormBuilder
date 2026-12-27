import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  validateStatus: (status) => (status >= 200 && status < 300) || status === 304,
});

// Request interceptor — attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor — handle 401 safely without breaking public/auth routes
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      const isPublicOrAuth =
        path === "/login" ||
        path === "/register" ||
        path === "/forgot-password" ||
        path === "/" ||
        path === "/demo" ||
        (path.startsWith("/forms/") &&
          !path.endsWith("/builder") &&
          !path.endsWith("/design") &&
          !path.endsWith("/preview") &&
          !path.endsWith("/print-designer") &&
          !path.includes("/submissions")) ||
        path.startsWith("/f/");

      if (!isPublicOrAuth) {
        localStorage.removeItem("token");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  },
);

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

export default api;
