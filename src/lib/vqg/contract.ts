import { VQG_CATALOG } from "./catalog.ts";

export const MAX_SNAPSHOT_BYTES = 8 * 1024 * 1024;
export type VqgPrefs = { receipt: string; basis: "NET" | "RAW"; selected: string[] };
export type VqgRow = { trade_date: string; adj_open: number; adj_high: number; adj_low: number; adj_close: number } & Record<string, string | number | null>;
export type VqgSnapshot = {
  contract_version: "VQG.VAP/1"; owner: "VQG"; security_id: string; frequency: "D"; snapshot_id: string;
  requested_as_of: string; data_as_of: string; rows: VqgRow[];
  provenance: { fetch_owner: "VDF"; storage: "PARQUET"; query_engine: "DuckDB"; calculation_owner: "VQG"; presentation_owner: "VAP"; source_ids: string[]; formula_revision: string; formula_sha256: string; definition_revision: string; history_start: string; history_rows: number; formal_approval: "NOT_ISSUED" };
  quality: { state: string; missing_net_volume: number; missing_net_turnover: number; notes: string[] };
  series: { key: string; name: string; definition_id: string; parameters: string; category?: string; common?: boolean }[];
  definition_implementation: { id: string; name: string; state: string; reason: string }[];
};

export function def_bridgeUrl(value: string): URL {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash || (url.pathname !== "/" && url.pathname !== "")) throw new Error("請使用不含帳密、查詢參數或子路徑的VQG服務網址");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new Error("遠端服務須使用HTTPS；本機可使用HTTP");
  return url;
}

export function def_validateSnapshot(value: unknown, expectedSecurity?: string): VqgSnapshot {
  if (!value || typeof value !== "object") throw new Error("VQG回應不是物件");
  const r = value as VqgSnapshot;
  const validHash = (x: unknown) => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
  if (r.owner !== "VQG" || r.contract_version !== "VQG.VAP/1" || r.frequency !== "D" || !validHash(r.snapshot_id)) throw new Error("VQG資料契約或版本不符");
  if (typeof r.security_id !== "string" || (expectedSecurity && r.security_id !== expectedSecurity)) throw new Error("回應證券代號與請求不符");
  const p = r.provenance;
  if (!p || p.fetch_owner !== "VDF" || p.storage !== "PARQUET" || p.query_engine !== "DuckDB" || p.calculation_owner !== "VQG" || p.presentation_owner !== "VAP" || p.definition_revision !== VQG_CATALOG.revision || !validHash(p.formula_sha256) || p.formal_approval !== "NOT_ISSUED" || !Array.isArray(p.source_ids) || p.source_ids.length !== 1 || p.source_ids.some((s) => typeof s !== "string" || !s)) throw new Error("來源、指標定義或公式證據不符");
  if (!Number.isFinite(Date.parse(r.requested_as_of)) || !Number.isFinite(Date.parse(r.data_as_of)) || Date.parse(r.data_as_of) > Date.parse(r.requested_as_of)) throw new Error("資料可用時間不符");
  if (!Array.isArray(r.rows) || !r.rows.length || r.rows.length > 5000) throw new Error("資料筆數不符");
  let previous = "";
  for (const row of r.rows) {
    if (typeof row.trade_date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(row.trade_date) || !Number.isFinite(Date.parse(row.trade_date)) || new Date(row.trade_date).toISOString().slice(0, 10) !== row.trade_date || row.trade_date <= previous) throw new Error("交易日期錯誤、重複或順序不符");
    previous = row.trade_date;
    if ([row.adj_open, row.adj_high, row.adj_low, row.adj_close].some((x) => typeof x !== "number" || !Number.isFinite(x) || x <= 0) || row.adj_high < Math.max(row.adj_open, row.adj_low, row.adj_close) || row.adj_low > Math.min(row.adj_open, row.adj_close)) throw new Error("調整後OHLC不完整");
    for (const [key, n] of Object.entries(row)) if (key !== "trade_date" && n !== null && (typeof n !== "number" || !Number.isFinite(n))) throw new Error(`非有限或非數值欄位：${key}`);
    for (const key of ["volume_raw", "turnover_raw", "volume_net", "turnover_net"]) if (!(key in row) || (row[key] !== null && Number(row[key]) < 0)) throw new Error("量值欄位缺漏或為負");
    if (row.volume_net !== null && (row.volume_raw === null || Number(row.volume_net) > Number(row.volume_raw))) throw new Error("扣當沖量大於原量");
    if (row.turnover_net !== null && (row.turnover_raw === null || Number(row.turnover_net) > Number(row.turnover_raw))) throw new Error("扣當沖值大於原值");
  }
  if (!Array.isArray(r.series) || r.series.some((s) => !s || typeof s.key !== "string" || !/^[a-z0-9_]+$/.test(s.key) || typeof s.name !== "string" || typeof s.parameters !== "string" || r.rows.some((row) => !(s.key in row)))) throw new Error("指標結果未對上定義");
  if (!r.quality || !Array.isArray(r.quality.notes) || r.quality.notes.some((n) => typeof n !== "string") || !Array.isArray(r.definition_implementation)) throw new Error("缺少品質或實作狀態");
  return r;
}

export async function def_loadSnapshot(base: string, query: { security_id: string; limit: number; source_id?: string }, signal: AbortSignal): Promise<VqgSnapshot> {
  const url = def_bridgeUrl(base); url.pathname = "/snapshot";
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  const response = await fetch(url, { signal, cache: "no-store", credentials: "omit", redirect: "error", headers: { Accept: "application/json" } });
  if (!response.headers.get("content-type")?.includes("application/json") || !response.body) throw new Error("VQG服務未回傳JSON資料契約");
  const reader = response.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > MAX_SNAPSHOT_BYTES) throw new Error("回應超過大小上限"); chunks.push(value); }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!response.ok) throw new Error(typeof data.message === "string" ? data.message : "VQG來源讀取失敗");
  return def_validateSnapshot(data, query.security_id);
}
