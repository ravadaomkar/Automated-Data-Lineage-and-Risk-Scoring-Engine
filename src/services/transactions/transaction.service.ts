import { API_CONFIG } from "@/config/api";
import { apiGet, apiPost } from "@/services/api/client";
import { LineageResponseSchema } from "@/schemas/lineage";
import { TransactionResponseSchema, TransactionSchema } from "@/schemas/transaction";
import type { LineageResponse } from "@/types/lineage";
import type { Transaction, TransactionCreateInput, TransactionResponse } from "@/types/transaction";

export interface TransactionQuery {
  limit?: number;
  status?: "PASS" | "QUAR" | "ALL";
  region?: string;
}

export interface CsvUploadResult {
  filename: string;
  columnsDetected: string[];
  ingested: number;
  passed: number;
  quarantined: number;
  skipped: number;
}

export async function getTransactions(query: TransactionQuery = {}): Promise<TransactionResponse> {
  const params = new URLSearchParams();
  params.set("limit", String(query.limit ?? 60));
  if (query.status && query.status !== "ALL") params.set("status", query.status);
  if (query.region && query.region !== "ALL") params.set("region", query.region);
  return apiGet(`/transactions?${params.toString()}`, TransactionResponseSchema);
}

export async function createTransaction(input: TransactionCreateInput): Promise<Transaction> {
  return apiPost("/transactions", input, TransactionSchema);
}

export async function simulateBatch(count = 1): Promise<TransactionResponse> {
  return apiPost(`/ingest/simulate?count=${count}`, {}, TransactionResponseSchema);
}

export async function pullLiveFeed(pair = "BTC-USD", count = 5): Promise<TransactionResponse> {
  return apiPost(`/ingest/live-feed?pair=${encodeURIComponent(pair)}&count=${count}`, {}, TransactionResponseSchema);
}

export async function uploadCsvFile(file: File): Promise<CsvUploadResult> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_CONFIG.BASE_URL}/ingest/csv`, { method: "POST", body: form });
  if (!res.ok) {
    const detail = await res.text().catch(() => res.statusText);
    throw new Error(detail);
  }
  return res.json();
}

export function getCsvExportUrl(status?: "PASS" | "QUAR"): string {
  return status ? `${API_CONFIG.BASE_URL}/export/csv?status=${status}` : `${API_CONFIG.BASE_URL}/export/csv`;
}

export async function getTransactionLineage(txId: string): Promise<LineageResponse> {
  return apiGet(`/lineage/${encodeURIComponent(txId)}`, LineageResponseSchema);
}
