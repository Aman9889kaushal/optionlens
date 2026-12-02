import axios from "axios";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export const api = axios.create({ baseURL: API_BASE_URL });

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem("optionlens_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface RowError {
  row: number;
  column?: string;
  reason: string;
}

/** API errors look like { statusCode, message, errors? } (see AllExceptionsFilter). */
interface ApiErrorBody {
  message?: string | string[];
  errors?: RowError[];
}

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return "Cannot reach the API. Is it running?";
    const data = error.response.data as ApiErrorBody | undefined;
    if (Array.isArray(data?.message)) return data.message.join(", ");
    if (data?.message) return data.message;
    return error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function rowErrors(error: unknown): RowError[] {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiErrorBody | undefined;
    return Array.isArray(data?.errors) ? data.errors : [];
  }
  return [];
}
