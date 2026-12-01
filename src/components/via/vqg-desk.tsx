import { useEffect, useRef, useState } from "react";
import { Plot } from "./resonance";
import { VQG_CATALOG, VQG_INPUT_REQUESTS } from "@/lib/vqg/catalog";
import { def_bridgeUrl, def_loadSnapshot, type VqgPrefs, type VqgSnapshot } from "@/lib/vqg/contract";

const DEFAULT_ENDPOINT = "http://127.0.0.1:8765";
const DEFAULT_SYMBOL = "2330";
const UP = "#c96b5a", DOWN = "#5a9e6f";
const figure = (x: unknown) => typeof x === "number" ? x.toLocaleString("zh-TW", { maximumFractionDigits: 2 }) : "—";

export function VqgDesk({ prefs, onPrefs }: { prefs: VqgPrefs; onPrefs: (patch: Partial<VqgPrefs>) => void }) {
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT), [symbol, setSymbol] = useState(DEFAULT_SYMBOL);
  const [limit, setLimit] = useState(240), [source, setSource] = useState("");
  const [snapshot, setSnapshot] = useState<VqgSnapshot | null>(null), [error, setError] = useState("");
  const [busy, setBusy] = useState(false), [pivot, setPivot] = useState(false);
  const [category, setCategory] = useState("常用");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);

  async function def_refresh() {
    pending.current?.abort(); const controller = new AbortController(); pending.current = controller;
    setBusy(true); setError(""); setSnapshot(null); onPrefs({ receipt: "LOADING" });
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const result = await def_loadSnapshot(endpoint.trim(), { security_id: symbol.trim(), limit, ...(source.trim() ? { source_id: source.trim() } : {}) }, controller.signal);
      if (pending.current !== controller) return;
      setSnapshot(result); onPrefs({ receipt: `${result.snapshot_id}:${result.rows[0].trade_date}:${result.rows.at(-1)?.trade_date}:${result.rows.length}` });
    } catch (e) {
      if (pending.current !== controller) return;
      setSnapshot(null); setError(e instanceof Error ? (e.name === "AbortError" ? "讀取逾時或已取消" : e.message) : "讀取失敗"); onPrefs({ receipt: "SOURCE_UNAVAILABLE" });
    } finally { window.clearTimeout(timer); if (pending.current === controller) { pending.current = null; setBusy(false); } }
  }

  const values = (key: string) => snapshot?.rows.map((r) => typeof r[key] === "number" ? r[key] as number : null) ?? [];
  const selectable = snapshot?.series.filter((s) => category === "全部" || category === "常用" ? category === "全部" || s.common : s.category === category) ?? [];
  const selected = snapshot?.series.filter((s) => prefs.selected.includes(s.key)) ?? [];
  const dates = snapshot?.rows.map((r) => r.trade_date) ?? [];
  const last = snapshot?.rows.at(-1);
  const volumeKey = prefs.basis === "NET" ? "volume_net" : "volume_raw", amountKey = prefs.basis === "NET" ? "turnover_net" : "turnover_raw";
  const color = (_: number, i: number) => snapshot && snapshot.rows[i].adj_close >= snapshot.rows[i].adj_open ? UP : DOWN;

  return <section className="border-t border-line" aria-label="VQG資料介接">
    <div className="flex flex-wrap items-end gap-2 border-b border-line p-3">
      <label className="min-w-0 flex-1 text-xs text-mute">VQG服務網址<input aria-label="VQG服務網址" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} className="mt-1 h-9 w-full min-w-40 border border-line bg-paper px-2 font-mono text-ink" /></label>
      <label className="text-xs text-mute">代號<input aria-label="VQG證券代號" value={symbol} onChange={(e) => setSymbol(e.target.value)} className="mt-1 block h-9 w-24 border border-line bg-paper px-2 text-ink" /></label>
      <label className="text-xs text-mute">來源（多來源時指定）<input aria-label="VQG來源代碼" value={source} onChange={(e) => setSource(e.target.value)} className="mt-1 block h-9 w-36 border border-line bg-paper px-2 text-ink" /></label>
      <label className="text-xs text-mute">顯示期間<select aria-label="VQG顯示期間" value={limit} onChange={(e) => setLimit(Number(e.target.value))} className="mt-1 block h-9 border border-line bg-paper px-2 text-ink">{[20, 60, 120, 240, 500].map((n) => <option key={n} value={n}>{n}交易日</option>)}</select></label>
      <button type="button" onClick={def_refresh} disabled={busy} className="h-9 bg-ink px-4 text-xs text-paper disabled:opacity-50">{busy ? "讀取中…" : "讀取 VQG"}</button>
    </div>
    <p className="border-b border-line px-3 py-2 text-xs text-mute">VDF 擷取 → Parquet → DuckDB → VQG 計算 → VAP 呈現。只在按讀取時更新；正式介接不以示範資料補缺。</p>
    {error && <p role="alert" className="border-b border-line bg-amber/10 p-3 text-sm text-amber">{error}。目前未顯示上一批資料。</p>}
    {!snapshot && !busy && <div className="p-6 text-sm text-mute"><p>待接 VDF Parquet 資料</p><p className="mt-2 text-xs">指標定義與32類原始需求已整理；此處尚未宣告你的本機資料庫、行情或回測已通過驗收。</p></div>}
    {snapshot && <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2 text-xs">
        <span>{snapshot.security_id} · {snapshot.provenance.source_ids.join(" / ")} · {dates[0]}—{dates.at(-1)} · {snapshot.rows.length}筆</span>
        <span className="font-mono text-amber">候選計算 · {snapshot.quality.state}</span>
      </div>
      <div className="via-scards" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <div className="via-sc"><p className="v">{figure(last?.adj_close)}</p><p className="l">調整後收盤</p></div>
        <div className="via-sc"><p className="v">{figure(last?.[volumeKey])}</p><p className="l">{prefs.basis === "NET" ? "扣當沖量" : "原成交量"} · 股</p></div>
        <div className="via-sc"><p className="v">{figure(last?.[amountKey])}</p><p className="l">{prefs.basis === "NET" ? "扣當沖成交值等值" : "原成交值"} · TWD</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 text-xs">
        <label>量值口徑<select aria-label="量值口徑" value={prefs.basis} onChange={(e) => onPrefs({ basis: e.target.value as "NET" | "RAW" })} className="ml-2 h-8 border border-line bg-paper px-2"><option value="NET">扣當沖（預設）</option><option value="RAW">原始量值（對照）</option></select></label>
        <span className="text-mute">量缺值 {snapshot.quality.missing_net_volume} · 值缺值 {snapshot.quality.missing_net_turnover}；空白不補0</span>
      </div>
      <div className="border-b border-line px-3 py-2"><h3 className="text-xs">調整後價格</h3><div className="h-[200px]"><Plot height={200} dates={dates} candles={{ o: snapshot.rows.map((r) => r.adj_open), h: snapshot.rows.map((r) => r.adj_high), l: snapshot.rows.map((r) => r.adj_low), c: snapshot.rows.map((r) => r.adj_close) }} /></div></div>
      {[[volumeKey, "成交量 · 股"], [amountKey, "成交值 · TWD"]].map(([key, title]) => <div key={key} className="border-b border-line px-3 py-2"><h3 className="text-xs">{prefs.basis === "NET" ? "扣當沖 " : "原始 "}{title}</h3><div className="h-[120px]"><Plot height={120} dates={dates} bars={{ values: values(key), color }} /></div></div>)}
      <fieldset className="flex flex-wrap gap-x-3 gap-y-2 border-b border-line p-3 text-xs"><legend className="px-1 text-mute">勾選 VQG 指標</legend><select aria-label="VQG指標分類" value={category} onChange={(e) => setCategory(e.target.value)} className="h-7 border border-line bg-paper px-2">{["常用", "趨勢", "動能", "波動／通道", "扣當沖量價", "風險／比較", "全部"].map((c) => <option key={c}>{c}</option>)}</select>{selectable.map((s) => <label key={s.key} className="inline-flex items-center gap-1"><input type="checkbox" checked={prefs.selected.includes(s.key)} onChange={() => onPrefs({ selected: prefs.selected.includes(s.key) ? prefs.selected.filter((k) => k !== s.key) : [...prefs.selected, s.key] })} />{s.name}</label>)}</fieldset>
      {selected.map((s) => <div key={s.key} className="border-b border-line px-3 py-2"><h3 className="text-xs">{s.name}<span className="ml-2 font-mono text-mute">{s.parameters}</span></h3><div className="h-[144px]"><Plot height={144} dates={dates} traces={[{ values: values(s.key), color: "#4c78a8" }]} /></div></div>)}
      <div className="border-b border-line p-3">
        <div className="flex items-center justify-between gap-2"><h3 className="text-xs">簡易 Pivot · 最近10筆 · 僅轉置顯示</h3><button type="button" className="h-8 border border-line px-2 text-xs" onClick={() => setPivot((p) => !p)}>{pivot ? "日期放列" : "指標放列"}</button></div>
        <div className="mt-2 overflow-x-auto"><table className="w-full whitespace-nowrap text-right font-mono text-[10px]"><thead><tr><th className="p-1 text-left">{pivot ? "指標" : "日期"}</th>{pivot ? snapshot.rows.slice(-10).map((r) => <th key={r.trade_date} className="p-1">{r.trade_date}</th>) : selected.map((s) => <th key={s.key} className="p-1">{s.name}</th>)}</tr></thead><tbody>{pivot ? selected.map((s) => <tr key={s.key}><td className="p-1 text-left">{s.name}</td>{snapshot.rows.slice(-10).map((r) => <td key={r.trade_date} className="p-1">{figure(r[s.key])}</td>)}</tr>) : snapshot.rows.slice(-10).map((r) => <tr key={r.trade_date}><td className="p-1 text-left">{r.trade_date}</td>{selected.map((s) => <td key={s.key} className="p-1">{figure(r[s.key])}</td>)}</tr>)}</tbody></table></div>
      </div>
      <details className="border-b border-line p-3 text-xs"><summary>來源、計算政策與待驗證項目</summary><p className="mt-2 break-all font-mono">資料可用至 {snapshot.data_as_of} · 結果 {snapshot.snapshot_id}</p><p className="mt-1">公式 {snapshot.provenance.formula_revision} · 暖機自 {snapshot.provenance.history_start}，共{snapshot.provenance.history_rows}筆</p>{snapshot.quality.notes.map((n) => <p key={n} className="mt-1 text-mute">{n}</p>)}<div className="mt-2 overflow-x-auto"><table className="w-full text-left"><tbody>{snapshot.definition_implementation.map((r) => <tr key={r.id}><td className="border-t border-line p-1">{r.id} · {r.name}</td><td className="border-t border-line p-1 text-amber">{r.state}</td></tr>)}</tbody></table></div></details>
    </>}
  </section>;
}

export function VqgDefinitions() {
  return <section className="min-w-0 border-t border-line"><div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"><p>VQG {VQG_CATALOG.version} · 220筆來源登錄／44項完善定義 · 不是220種獨立算法</p><a href="/vqg/index.html" target="_blank" rel="noreferrer" className="underline">另開完整矩陣</a></div><iframe title="VQG 指標定義矩陣" src="/vqg/index.html" className="h-[850px] w-full border-0" /></section>;
}

export function VqgInputs() {
  const [query, setQuery] = useState("");
  const rows = VQG_INPUT_REQUESTS.filter((r) => JSON.stringify(r).toLowerCase().includes(query.toLowerCase()));
  return <section className="min-w-0 border-t border-line p-3"><h3 className="text-sm">VQG 提交給 VDF 的原始資料清單</h3><p className="mt-1 text-xs text-mute">32類 · Parquet正本／DuckDB查詢 · VDF擷取、VQG定義與驗算、VAP呈現。清單列號不是正式SSOT發號。</p><input aria-label="搜尋原始資料需求" placeholder="搜尋名稱、欄位、來源" className="my-3 h-9 w-full border border-line bg-paper px-2 text-xs" value={query} onChange={(e) => setQuery(e.target.value)} /><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead><tr>{["列號／優先", "VDF擷取內容", "來源候選", "驗證"].map((t) => <th key={t} className="border-b border-line p-2">{t}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r.request_id}><td className="border-b border-line p-2 font-mono">{r.request_id}<br />{r.priority}</td><td className="border-b border-line p-2"><details><summary>{r.name_zh}</summary><p className="mt-2 break-words font-mono text-[10px] text-mute">{r.raw_required_fields.join(" · ")}</p></details></td><td className="border-b border-line p-2">{r.sources}</td><td className="border-b border-line p-2 text-amber">待VDF來源核驗</td></tr>)}</tbody></table></div></section>;
}

const SYSTEM_ROLES = [
  { owner: "VCGC", purpose: "治理、工具與驗收收據", input: "各系統自報狀態與版本", output: "可追溯治理收據", engine: "讀取既有管理器收據；不代執行其他系統" },
  { owner: "VDF", purpose: "來源擷取與增量整理", input: "官方／授權來源、多資料夾及既有資料", output: "Parquet原始資料與PIT證據", engine: "擷取仍走VDF管理器；本介面只讀" },
  { owner: "VRN", purpose: "文件擷取與財務證據", input: "財報、研報及原始文件", output: "EPS／BVPS／DPS等欄位與證據", engine: "由VRN驗證公告、頁碼與來源；待介接" },
  { owner: "VQG", purpose: "定義、參數、計算與測試", input: "VDF Parquet／VRN已核實欄位", output: "候選指標Parquet與VAP結果契約", engine: "CORE候選核心；正式驗收未通過前不宣告完成" },
  { owner: "VAP", purpose: "HTML圖表、矩陣、模板與Pivot", input: "VQG計算結果與各系統收據", output: "同步後的圖表與操作介面", engine: "SYNCHRONIZER；完整內容比對決定NOOP" },
] as const;

type SystemStatus = { owner: string; lamp: string; state: string; observed_at?: string; valid_until?: string; revision?: string; checks?: { passed: number; failed: number; not_run: number } };

export function VqgSystems() {
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT), [statuses, setStatuses] = useState<SystemStatus[]>([]);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);
  async function def_refreshSystems() {
    pending.current?.abort(); const controller = new AbortController(); pending.current = controller;
    setBusy(true); setError(""); setStatuses([]);
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const url = def_bridgeUrl(endpoint); url.pathname = "/systems";
      const response = await fetch(url, { signal: controller.signal, credentials: "omit", cache: "no-store", redirect: "error" });
      const text = await response.text(); if (text.length > 65536) throw new Error("收據回應過大");
      const data = JSON.parse(text);
      if (!response.ok || data.schema !== "VIA.SYSTEMS/1" || !Array.isArray(data.systems) || data.systems.length !== 5 || new Set(data.systems.map((r: SystemStatus) => r.owner)).size !== 5 || data.systems.some((r: SystemStatus) => !SYSTEM_ROLES.some((s) => s.owner === r.owner) || !["GREEN", "YELLOW", "RED", "GRAY"].includes(r.lamp) || typeof r.state !== "string")) throw new Error("五系統收據契約不符");
      if (pending.current === controller) setStatuses(data.systems);
    } catch (e) { if (pending.current === controller) setError(e instanceof Error ? e.message : "收據讀取失敗"); }
    finally { window.clearTimeout(timer); if (pending.current === controller) { pending.current = null; setBusy(false); } }
  }
  return <section className="min-w-0 border-t border-line p-3" aria-label="五系統整合">
    <h3 className="text-sm">VCGC · VDF · VRN · VQG · VAP</h3>
    <p className="mt-1 text-xs text-mute">各系統保留獨立入口與正本。缺收據、過期收據、格式不符及僅樣本測試均不視為實機完成。</p>
    <div className="my-3 flex flex-wrap gap-2"><input aria-label="五系統收據服務網址" className="h-9 min-w-40 flex-1 border border-line bg-paper px-2 font-mono text-xs" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} /><button type="button" className="h-9 bg-ink px-3 text-xs text-paper" disabled={busy} onClick={def_refreshSystems}>{busy ? "讀取中…" : "更新五系統收據"}</button></div>
    {error && <p role="alert" className="mb-2 text-xs text-amber">{error}</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs"><thead><tr>{["系統／分工", "輸入", "輸出", "引擎介接", "本輪證據"].map((t) => <th key={t} className="border-b border-line p-2">{t}</th>)}</tr></thead><tbody>{SYSTEM_ROLES.map((r) => { const status = statuses.find((s) => s.owner === r.owner); return <tr key={r.owner}><td className="border-b border-line p-2"><strong>{r.owner}</strong><br />{r.purpose}</td><td className="border-b border-line p-2">{r.input}</td><td className="border-b border-line p-2">{r.output}</td><td className="border-b border-line p-2">{r.engine}</td><td className="border-b border-line p-2"><span className={status?.lamp === "GREEN" ? "text-down" : status?.lamp === "RED" ? "text-up" : "text-amber"}>{status ? `${status.lamp} · ${status.state}` : "待接／待驗證"}</span>{status?.observed_at && <p className="mt-1 font-mono text-[10px]">{status.observed_at}</p>}{status?.checks && <p className="mt-1">PASS {status.checks.passed} / FAIL {status.checks.failed} / 未跑 {status.checks.not_run}</p>}</td></tr>; })}</tbody></table></div>
    <p className="mt-3 text-xs text-mute">Parquet為本版可執行的資料讀取介面。CSV、Google Sheets、JSON、SQLite、SQL等來源由VDF先整理為登錄契約；現役轉接器與來源覆蓋仍待各管理器核實。</p>
  </section>;
}
