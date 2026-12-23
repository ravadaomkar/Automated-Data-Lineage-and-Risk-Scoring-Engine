import type { ZodType } from "zod";
import { API_CONFIG } from "@/config/api";

export async function apiGet<T>(endpoint: string, schema: ZodType<T>): Promise<T> {
  const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`);
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status} ${response.statusText}`);
  }
  return schema.parse(await response.json());
}

export async function apiPost<TBody, TResult>(
  endpoint: string,
  payload: TBody,
  schema: ZodType<TResult>,
): Promise<TResult> {
  const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => response.statusText);
    throw new Error(`POST ${endpoint} failed: ${response.status} ${detail}`);
  }
  return schema.parse(await response.json());
}

export async function apiDownload(endpoint: string, fallbackFilename: string): Promise<void> {
  const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`);
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status} ${response.statusText}`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fallbackFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
