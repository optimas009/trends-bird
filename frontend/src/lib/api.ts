import axios, { AxiosError, type AxiosRequestConfig } from "axios";
import type { ApiEnvelope } from "./types";
import { getCookie } from "./utils";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";
const CSRF_COOKIE_NAME = import.meta.env.VITE_CSRF_COOKIE_NAME ?? "csrf_token";

let accessToken: string | null = sessionStorage.getItem("tb_access_token");
let onSessionLost: (() => void) | null = null;
let refreshPromise: Promise<string> | null = null;

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

const refreshClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

export const setAccessToken = (token: string | null) => {
  accessToken = token;
  if (token) sessionStorage.setItem("tb_access_token", token);
  else sessionStorage.removeItem("tb_access_token");
};

export const getAccessToken = () => accessToken;

export const setSessionLostHandler = (handler: (() => void) | null) => {
  onSessionLost = handler;
};

export const readCsrfToken = () =>
  getCookie(CSRF_COOKIE_NAME) ?? sessionStorage.getItem("tb_csrf_token");

export const storeCsrfToken = (token: string | null) => {
  if (token) sessionStorage.setItem("tb_csrf_token", token);
  else sessionStorage.removeItem("tb_csrf_token");
};

export async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const csrfToken = readCsrfToken();
    if (!csrfToken) throw new Error("No refresh session is available");
    const response = await refreshClient.post<
      ApiEnvelope<{ accessToken: string; csrfToken: string }>
    >("/auth/refresh", undefined, { headers: { "X-CSRF-Token": csrfToken } });
    const token = response.data.data.accessToken;
    setAccessToken(token);
    storeCsrfToken(response.data.data.csrfToken);
    return token;
  })();
  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      | (AxiosRequestConfig & { _retried?: boolean })
      | undefined;
    const path = original?.url ?? "";
    const isAuthEndpoint =
      path.includes("/auth/login") || path.includes("/auth/refresh");
    if (
      error.response?.status !== 401 ||
      !original ||
      original._retried ||
      isAuthEndpoint
    ) {
      return Promise.reject(error);
    }
    original._retried = true;
    try {
      const token = await refreshAccessToken();
      original.headers = {
        ...original.headers,
        Authorization: `Bearer ${token}`,
      };
      return api.request(original);
    } catch (refreshError) {
      setAccessToken(null);
      storeCsrfToken(null);
      onSessionLost?.();
      return Promise.reject(refreshError);
    }
  },
);

export async function getData<T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<{ data: T; meta?: ApiEnvelope<T>["meta"] }> {
  const response = await api.get<ApiEnvelope<T>>(url, config);
  return { data: response.data.data, meta: response.data.meta };
}

export async function sendData<T>(
  method: "post" | "patch" | "delete",
  url: string,
  body?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  const response = await api.request<ApiEnvelope<T>>({
    method,
    url,
    data: body,
    ...config,
  });
  return response.data.data;
}
