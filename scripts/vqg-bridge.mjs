import { def_readReceipts, RECEIPT_OWNERS } from "./via-system-receipts.mjs";
/** VQG local service: VDF Parquet -> DuckDB -> VQG -> read-only VAP DTO. */
import { createServer } from "node:http";
import { readFile, readdir, realpath, stat, mkdir, rename, unlink } from "node:fs/promises";
import { resolve, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { DuckDBInstance, listValue } from "@duckdb/node-api";
import { def_compute, VQG_CONTRACT, VQG_FORMULA_REVISION, VQG_PARAMS, VQG_SERIES } from "../src/lib/vqg/compute.ts";
import { VQG_CATALOG, VQG_INPUT_REQUESTS, VQG_REFINED } from "../src/lib/vqg/catalog.ts";

export const BRIDGE_LIMITS = Object.freeze({ files: 1024, depth: 5, rawRows: 50000, rows: 5000, responseBytes: 8 * 1024 * 1024, memory: "512MB", threads: "2", timeoutMs: 15000 });
export const DEFAULT_PORT = 8765;
export const DEFAULT_ORIGINS = ["http://localhost:8080", "http://127.0.0.1:8080", "http://localhost:8081", "http://127.0.0.1:8081"];
export const RAW_COLUMNS = ["security_id", "trade_date", "adj_open", "adj_high", "adj_low", "adj_close", "source_id", "available_at", "revision_seq", "price_basis_id"];
export const OPTIONAL_COLUMNS = ["volume_shares", "turnover_value", "daytrade_volume_shares", "daytrade_buy_value", "daytrade_sell_value", "volume_unit", "currency", "daytrade_counting_basis", "daytrade_value_basis", "deduction_count", "benchmark_adj_close", "benchmark_id", "benchmark_basis_id"];
const NUMERIC = new Set(["adj_open", "adj_high", "adj_low", "adj_close", "volume_shares", "turnover_value", "daytrade_volume_shares", "daytrade_buy_value", "daytrade_sell_value", "deduction_count", "benchmark_adj_close", "revision_seq"]);
const BLOCKED = ["VQG-D1-B001", "VQG-D1-R003", "VQG-D1-R004", "VQG-D1-R005", "VQG-D1-R006", "VQG-D1-R007"];
const sqlString = (s) => `'${String(s).replaceAll("'", "''")}'`;
const sqlIdent = (s) => `"${String(s).replaceAll('"', '""')}"`;
const hash = (value) => createHash("sha256").update(typeof value === "string" || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest("hex");
const fail = (code, message, status = 422) => Object.assign(new Error(message), { code, status });
const LOADED_FORMULA_SHA = hash(await readFile(new URL("../src/lib/vqg/compute.ts", import.meta.url)));

export async function def_priceFiles(sources) {
  const found = new Set();
  async function def_walk(path, depth) {
    if (depth > BRIDGE_LIMITS.depth) throw fail("SOURCE_DEPTH", "資料夾層數超過上限");
    const resolved = await realpath(path); const info = await stat(resolved);
    if (info.isFile()) { if (extname(resolved).toLowerCase() !== ".parquet") throw fail("PARQUET_ONLY", "VQG只接收VDF正規化後的Parquet"); found.add(resolved); }
    else if (info.isDirectory()) {
      for (const item of await readdir(resolved, { withFileTypes: true })) {
        if (item.isSymbolicLink()) continue;
        if (item.isDirectory() || item.name.toLowerCase().endsWith(".parquet")) await def_walk(join(resolved, item.name), depth + 1);
      }
    }
    if (found.size > BRIDGE_LIMITS.files) throw fail("SOURCE_LIMIT", "Parquet分片數超過上限");
  }
  for (const source of sources) await def_walk(resolve(source), 0);
  if (!found.size) throw fail("NO_VDF_PARQUET", "尚未設定可讀的VDF價格Parquet");
  return [...found].sort();
}

export function def_validateOptions(query) {
  const allowed = new Set(["security_id", "as_of", "limit", "source_id"]);
  for (const key of Object.keys(query)) if (!allowed.has(key)) throw fail("UNKNOWN_PARAMETER", `未知參數：${key}`);
  const symbol = String(query.security_id ?? "");
  if (!/^[A-Za-z0-9^][A-Za-z0-9.^_-]{0,31}$/.test(symbol)) throw fail("INVALID_SECURITY", "證券代號格式不符");
  const limit = Number(query.limit ?? 240);
  if (!Number.isInteger(limit) || limit < 1 || limit > BRIDGE_LIMITS.rows) throw fail("INVALID_LIMIT", "顯示筆數須為1至5000整數");
  const text = String(query.as_of ?? new Date().toISOString());
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(text) || !Number.isFinite(Date.parse(text))) throw fail("INVALID_ASOF", "as_of須為含時區的ISO時間");
  const source = query.source_id === undefined ? null : String(query.source_id);
  if (source !== null && (!source || source.length > 128)) throw fail("INVALID_SOURCE", "來源代碼不符");
  return { symbol, limit, asOf: new Date(text).toISOString(), source };
}

export async function def_readPrices(config, query) {
  const options = def_validateOptions(query); const files = await def_priceFiles(config.prices ?? []);
  const instance = await DuckDBInstance.create(":memory:", { memory_limit: BRIDGE_LIMITS.memory, threads: BRIDGE_LIMITS.threads });
  const connection = await instance.connect();
  const timer = setTimeout(() => connection.interrupt(), BRIDGE_LIMITS.timeoutMs);
  try {
    const paths = listValue(files);
    const schema = (await connection.runAndReadAll("DESCRIBE SELECT * FROM read_parquet($paths, union_by_name=true, hive_partitioning=false)", { paths })).getRowObjectsJson();
    const existing = new Set(schema.map((r) => r.column_name));
    const columns = config.columns ?? {};
    if (Object.keys(columns).some((k) => ![...RAW_COLUMNS, ...OPTIONAL_COLUMNS].includes(k))) throw fail("COLUMN_MAP", "欄位映射含未登錄欄位");
    const projection = [...RAW_COLUMNS, ...OPTIONAL_COLUMNS].map((key) => {
      const source = columns[key] ?? key;
      if (typeof source !== "string" || !source || source.length > 160) throw fail("COLUMN_MAP", "欄位名稱無效");
      if (!existing.has(source)) {
        if (RAW_COLUMNS.includes(key)) throw fail("RAW_SCHEMA", `缺少必要欄位：${key}`);
        return `NULL AS ${sqlIdent(key)}`;
      }
      return `${sqlIdent(source)} AS ${sqlIdent(key)}`;
    }).join(", ");
    const rows = (await connection.runAndReadAll(`WITH raw AS (SELECT ${projection} FROM read_parquet($paths, union_by_name=true, hive_partitioning=false)) SELECT * FROM raw WHERE CAST(security_id AS VARCHAR) = $symbol LIMIT ${BRIDGE_LIMITS.rawRows + 1}`, { paths, symbol: options.symbol })).getRowObjectsJson();
    if (rows.length > BRIDGE_LIMITS.rawRows) throw fail("RAW_ROW_LIMIT", "單一證券修訂資料量超過上限");
    const latest = new Map(), revisions = new Map();
    for (const raw of rows) {
      const row = { ...raw };
      if (!/^\d{4}-\d\d-\d\d$/.test(String(row.trade_date)) || new Date(String(row.trade_date)).toISOString().slice(0, 10) !== row.trade_date) throw fail("TRADE_DATE", "交易日期須為有效YYYY-MM-DD");
      if (!/[T ]\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d(?::?\d\d)?)$/.test(String(row.available_at))) throw fail("PIT_TIMEZONE", "可用時間須明示時區");
      const available = new Date(String(row.available_at));
      if (!Number.isFinite(available.getTime()) || !row.source_id || row.revision_seq == null || !Number.isInteger(Number(row.revision_seq)) || Number(row.revision_seq) < 0) throw fail("PIT_METADATA", "可用時間、來源或修訂序號未核實");
      row.available_at = available.toISOString(); row.source_id = String(row.source_id); row.security_id = String(row.security_id);
      for (const key of NUMERIC) {
        if (row[key] === null || row[key] === undefined) { row[key] = null; continue; }
        if (!Number.isFinite(Number(row[key]))) throw fail("NONFINITE_INPUT", `非有限數值：${key}`);
        row[key] = Number(row[key]);
      }
      if (options.source && row.source_id !== options.source) continue;
      if (available.getTime() > Date.parse(options.asOf)) continue;
      if (Date.parse(`${row.trade_date}T00:00:00+08:00`) > Date.parse(options.asOf)) continue;
      if (available.getTime() < Date.parse(`${row.trade_date}T00:00:00+08:00`)) throw fail("PIT_BEFORE_OBSERVATION", "可用時間早於觀測交易日");
      const revisionKey = JSON.stringify([row.trade_date, row.source_id, row.available_at, row.revision_seq]);
      const content = JSON.stringify(row);
      if (revisions.has(revisionKey) && revisions.get(revisionKey) !== content) throw fail("REVISION_CONFLICT", "同一來源修訂鍵有不同內容，不能任意取一筆");
      revisions.set(revisionKey, content);
      const key = JSON.stringify([row.trade_date, row.source_id]); const old = latest.get(key);
      if (!old || row.available_at > old.available_at || (row.available_at === old.available_at && row.revision_seq > old.revision_seq)) latest.set(key, row);
    }
    const selected = [...latest.values()].sort((a, b) => a.trade_date.localeCompare(b.trade_date));
    if (!selected.length) throw fail("NO_AVAILABLE_DATA", "指定時點沒有可用資料；未以示範資料替代", 404);
    if (selected.length > BRIDGE_LIMITS.rows) throw fail("HISTORY_LIMIT", "歷史長度超過5000交易日，請先由VDF分區");
    const sources = [...new Set(selected.map((r) => r.source_id))];
    if (sources.length !== 1) throw fail("SOURCE_AMBIGUITY", "有多個資料來源，請明確指定source_id");
    if (new Set(selected.map((r) => r.price_basis_id)).size !== 1 || !selected[0].price_basis_id) throw fail("PRICE_BASIS", "還原基礎缺漏或混用");
    const dates = new Set();
    for (const row of selected) {
      if (dates.has(row.trade_date)) throw fail("DUPLICATE_DAY", "交易日重複"); dates.add(row.trade_date);
      const px = [row.adj_open, row.adj_high, row.adj_low, row.adj_close];
      if (px.some((x) => typeof x !== "number" || !Number.isFinite(x) || x <= 0) || row.adj_high < Math.max(row.adj_open, row.adj_close, row.adj_low) || row.adj_low > Math.min(row.adj_open, row.adj_close)) throw fail("ADJUSTED_PRICE", "調整後OHLC缺漏、非正值或高低價不一致");
      for (const key of ["volume_shares", "turnover_value", "daytrade_volume_shares", "daytrade_buy_value", "daytrade_sell_value"]) if (row[key] !== null && row[key] < 0) throw fail("NEGATIVE_TRADING", "原始量值不得為負");
    }
    return { rows: selected, files: files.length, options, sources };
  } finally { clearTimeout(timer); connection.closeSync(); instance.closeSync(); }
}

export async function def_snapshot(config, query) {
  const input = await def_readPrices(config, query);
  const all = def_compute(input.rows);
  const formulaSha = hash(await readFile(new URL("../src/lib/vqg/compute.ts", import.meta.url)));
  if (formulaSha !== LOADED_FORMULA_SHA) throw fail("FORMULA_SOURCE_CHANGED", "公式來源已變更，請由管理器重新啟動VQG服務後再讀取");
  const snapshotId = hash({ rows: input.rows, formula: formulaSha, definitions: VQG_CATALOG.hashes, parameters: VQG_PARAMS });
  const missingVolume = all.filter((r) => r.volume_net === null).length, missingValue = all.filter((r) => r.turnover_net === null).length;
  return {
    contract_version: VQG_CONTRACT, owner: "VQG", security_id: input.options.symbol, frequency: "D", snapshot_id: snapshotId,
    requested_as_of: input.options.asOf, data_as_of: input.rows.reduce((a, r) => r.available_at > a ? r.available_at : a, ""),
    provenance: { fetch_owner: "VDF", storage: "PARQUET", query_engine: "DuckDB", calculation_owner: "VQG", presentation_owner: "VAP", source_ids: input.sources, source_files: input.files, formula_revision: VQG_FORMULA_REVISION, formula_sha256: formulaSha, definition_revision: VQG_CATALOG.revision, parameter_profile: VQG_PARAMS, history_start: input.rows[0].trade_date, history_rows: all.length, formal_approval: "NOT_ISSUED" },
    quality: { state: missingVolume || missingValue ? "PARTIAL" : "CONTRACT_CHECKED", missing_net_volume: missingVolume, missing_net_turnover: missingValue, benchmark_input_rows: input.rows.filter((r) => r.benchmark_adj_close !== null).length, notes: ["An為扣除當沖買賣值平均的參與等值proxy，非精確逐筆非當沖額或淨流入", "日VWAP是還原HLC3與扣當沖量的加權參考，不是機構真實成本", "所有計算仍為候選實作；登錄定義不等於正式驗收", "每日RSI歷史位置只使用t−1以前的252／120日；不同頻率須另定義"] },
    definition_implementation: VQG_REFINED.map((r) => ({ id: r.id, name: r.name, state: BLOCKED.includes(r.id) ? "BLOCKED_REQUIRED_INPUT" : r.id === "VQG-D1-F002" ? "DAILY_PROXY_VARIANT_ONLY" : "IMPLEMENTED_CANDIDATE", reason: BLOCKED.includes(r.id) ? "需要當時成分、官方VIX或含成本策略淨值／無風險利率，不能用單股價格冒充" : "獨立數值等價與正式驗收仍待完成" })),
    series: VQG_SERIES, rows: all.slice(-input.options.limit),
  };
}

export async function def_exportParquet(snapshot, outputRoot) {
  const dir = resolve(outputRoot, `security_id=${snapshot.security_id}`, `formula=${VQG_FORMULA_REVISION.replaceAll("/", "_")}`);
  await mkdir(dir, { recursive: true });
  const exportId = hash({ snapshot: snapshot.snapshot_id, rows: snapshot.rows });
  const target = join(dir, `${exportId}.parquet`), temp = join(dir, `.${randomUUID()}.partial.parquet`);
  const instance = await DuckDBInstance.create(":memory:"), c = await instance.connect();
  const features = Object.keys(snapshot.rows[0]).filter((key) => key !== "trade_date");
  async function def_verify(path) {
    const rows = (await c.runAndReadAll("SELECT * FROM read_parquet($file)", { file: path })).getRowObjectsJson();
    if (rows.length !== snapshot.rows.length || rows.some((r) => r.snapshot_id !== snapshot.snapshot_id || r.security_id !== snapshot.security_id || r.formula_sha256 !== snapshot.provenance.formula_sha256)) throw fail("EXPORT_VERIFICATION", "Parquet中繼資料驗證失敗");
    const restored = rows.map((r) => Object.fromEntries(["trade_date", ...features].map((key) => [key, r[key]])));
    if (JSON.stringify(restored) !== JSON.stringify(snapshot.rows)) throw fail("EXPORT_VERIFICATION", "Parquet內容驗證失敗，未覆蓋既有檔案");
  }
  try {
    let exists = true; try { await stat(target); } catch (e) { if (e.code !== "ENOENT") throw e; exists = false; }
    if (exists) { await def_verify(target); return { status: "NOOP", path: target }; }
    const project = ["CAST(json_extract_string(value, '$.trade_date') AS DATE) AS trade_date", ...features.map((key) => `CAST(json_extract(value, ${sqlString(`$.${key}`)}) AS DOUBLE) AS ${sqlIdent(key)}`)];
    await c.run(`CREATE TEMP TABLE vqg_export AS SELECT ${project.join(", ")}, $security AS security_id, $snapshot AS snapshot_id, $revision AS formula_revision, $formulaSha AS formula_sha256, $definition AS definition_revision, $asof AS data_as_of FROM json_each($rows)`, { rows: JSON.stringify(snapshot.rows), security: snapshot.security_id, snapshot: snapshot.snapshot_id, revision: VQG_FORMULA_REVISION, formulaSha: snapshot.provenance.formula_sha256, definition: VQG_CATALOG.revision, asof: snapshot.data_as_of });
    await c.run(`COPY vqg_export TO ${sqlString(temp)} (FORMAT PARQUET, COMPRESSION ZSTD)`);
    await def_verify(temp);
    await rename(temp, target);
    return { status: "COMMIT", path: target, rows: snapshot.rows.length };
  } finally { c.closeSync(); instance.closeSync(); await unlink(temp).catch(() => {}); }
}

export async function def_createBridge(config) {
  const origins = new Set(config.origins ?? DEFAULT_ORIGINS);
  for (const origin of origins) if (new URL(origin).origin !== origin || !/^https?:/.test(origin)) throw fail("ORIGIN_CONFIG", "來源須為明確http(s) origin");
  let active = 0;
  let lastSnapshot = null;
  const server = createServer(async (request, response) => {
    response.setHeader("Cache-Control", "no-store"); response.setHeader("X-Content-Type-Options", "nosniff"); response.setHeader("Content-Type", "application/json; charset=utf-8");
    const send = (status, value) => { const bytes = JSON.stringify(value); if (Buffer.byteLength(bytes) > BRIDGE_LIMITS.responseBytes) { response.writeHead(413); response.end('{"code":"RESPONSE_LIMIT","message":"請縮短顯示區間"}'); } else { response.writeHead(status); response.end(bytes); } };
    try {
      const host = new URL(`http://${request.headers.host}`).hostname;
      if (!["127.0.0.1", "localhost", "[::1]"].includes(host)) throw fail("HOST_DENIED", "僅允許本機Host", 403);
      const origin = request.headers.origin;
      if (origin && !origins.has(origin)) throw fail("ORIGIN_DENIED", "此介面來源未獲設定允許", 403);
      if (origin) { response.setHeader("Access-Control-Allow-Origin", origin); response.setHeader("Vary", "Origin"); response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS"); response.setHeader("Access-Control-Allow-Private-Network", "true"); }
      if (request.method === "OPTIONS") { response.writeHead(204); response.end(); return; }
      if (request.method !== "GET") throw fail("READ_ONLY", "此服務僅提供唯讀GET", 405);
      const url = new URL(request.url, "http://127.0.0.1");
      if (url.pathname === "/health") { send(200, { owner: "VQG", contract_version: VQG_CONTRACT, state: config.prices?.length ? "CONFIGURED_NOT_AUDITED" : "WAITING_VDF", formula_revision: VQG_FORMULA_REVISION }); return; }
      if (url.pathname === "/systems") {
        send(200, { schema: "VIA.SYSTEMS/1", systems: [
          { owner: "VAP", lamp: "YELLOW", state: "UI_IMPLEMENTED_HOST_ACCEPTANCE_PENDING" },
          ...(await def_readReceipts(config.receipts)),
          { owner: "VQG", lamp: "YELLOW", state: lastSnapshot ? "CANDIDATE_RESULT_AVAILABLE" : "WAITING_INPUT", snapshot_id: lastSnapshot?.snapshot_id ?? null },
        ] }); return;
      }
      if (url.pathname === "/catalog") { send(200, { metadata: VQG_CATALOG, inputs: VQG_INPUT_REQUESTS }); return; }
      if (url.pathname !== "/snapshot") throw fail("NOT_FOUND", "沒有此介面", 404);
      const keys = [...url.searchParams.keys()]; if (new Set(keys).size !== keys.length) throw fail("DUPLICATE_PARAMETER", "參數不得重複");
      if (active >= 2) throw fail("BUSY", "請等前次讀取完成", 429);
      active += 1;
      try { const snapshot = await def_snapshot(config, Object.fromEntries(url.searchParams)); lastSnapshot = { snapshot_id: snapshot.snapshot_id }; send(200, snapshot); } finally { active -= 1; }
    } catch (error) { send(error.status ?? 422, { code: error.code ?? "SOURCE_READ_FAILED", message: error.status ? error.message : "來源讀取失敗；請核對VDF欄位、來源設定與可用時間" }); }
  });
  server.requestTimeout = BRIDGE_LIMITS.timeoutMs;
  await new Promise((ok, reject) => { server.once("error", reject); server.listen(config.port ?? DEFAULT_PORT, "127.0.0.1", ok); });
  return server;
}

async function def_main() {
  const { values } = parseArgs({ options: { config: { type: "string" }, prices: { type: "string", multiple: true }, "allow-origin": { type: "string", multiple: true }, port: { type: "string" }, symbol: { type: "string" }, "as-of": { type: "string" }, output: { type: "string" }, source: { type: "string" }, limit: { type: "string" } } });
  let config = { prices: [] };
  if (values.config) {
    const bytes = await readFile(values.config); if (bytes.length > 65536) throw fail("CONFIG_LIMIT", "設定檔過大");
    config = JSON.parse(bytes.toString());
    if (Object.keys(config).some((k) => !["prices", "columns", "origins", "port", "receipts"].includes(k))) throw fail("CONFIG_KEYS", "設定檔含未知項目");
    if (config.receipts) { if (Object.keys(config.receipts).some((k) => !RECEIPT_OWNERS.includes(k))) throw fail("RECEIPT_OWNER", "收據歸屬不符"); config.receipts = Object.fromEntries(Object.entries(config.receipts).map(([k, p]) => [k, resolve(dirname(resolve(values.config)), p)])); }
    config.prices = (config.prices ?? []).map((p) => resolve(dirname(resolve(values.config)), p));
  }
  config.prices = [...config.prices, ...(values.prices ?? [])];
  if (values["allow-origin"]) config.origins = values["allow-origin"];
  if (values.port) config.port = Number(values.port);
  if (config.port !== undefined && (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535)) throw fail("PORT_CONFIG", "服務連接埠不符");
  if (values.output) {
    const snapshot = await def_snapshot(config, { security_id: values.symbol, ...(values["as-of"] ? { as_of: values["as-of"] } : {}), ...(values.source ? { source_id: values.source } : {}), limit: values.limit ?? String(BRIDGE_LIMITS.rows) });
    console.log(JSON.stringify(await def_exportParquet(snapshot, values.output))); return;
  }
  const server = await def_createBridge(config);
  console.log(`VQG local bridge ready · ${VQG_CONTRACT} · port ${server.address().port} · raw fetching belongs to VDF`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await def_main();
