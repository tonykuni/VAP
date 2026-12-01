import { useEffect, useState } from "react";
import { EXTRACT } from "@/lib/via/extract-registry";
import { FIS_SNAPSHOT } from "@/lib/via/fis-snapshot";
import type { EngineParams } from "@/lib/via/engine";

const FACES = [
  { id: "flow", label: "工作流" },
  { id: "index", label: "指數 ETF" },
  { id: "etf", label: "主動 ETF" },
  { id: "money", label: "資金流" },
  { id: "vcgc", label: "v0194" },
] as const;

type Face = (typeof FACES)[number]["id"];

const NODES = [
  {
    id: "etl_load_quotes",
    label: "載入股價",
    layer: "data_pipeline",
    api: "python:load_quotes(df) -> df",
    io: "parquet://quotes → duckdb://main.quotes",
    rate: "12500/s",
  },
  {
    id: "etl_load_macro",
    label: "載入總經",
    layer: "data_pipeline",
    api: "python:load_macro(df) -> df",
    io: "csv://macro → duckdb://main.macro",
    rate: "400/s",
  },
  {
    id: "feat_engineering",
    label: "特徵工程",
    layer: "data_pipeline",
    api: "python:build_features(df) -> df",
    io: "quotes + macro → duckdb://main.features",
    rate: "12000/s",
  },
  {
    id: "model_backtest",
    label: "回測模型",
    layer: "quant_research",
    api: "python:run_backtest(df) -> metrics",
    io: "features → parquet://backtest/results.parquet",
    rate: "350/s",
  },
  {
    id: "report_dashboard",
    label: "產出報表",
    layer: "presentation",
    api: "python:render_report(metrics) -> html",
    io: "results.parquet → html://report.html",
    rate: "回饋 10/s",
  },
];

const PERF = [
  { id: "etl_load_quotes", label: "載入股價", mean: 1.21, cv: 0.06, share: 8, warn: false },
  { id: "etl_load_macro", label: "載入總經", mean: 0.39, cv: 0.1, share: 0, warn: false },
  { id: "feat_engineering", label: "特徵工程", mean: 3.24, cv: 0.07, share: 20, warn: false },
  { id: "model_backtest", label: "回測模型", mean: 9.79, cv: 0.28, share: 59, warn: true },
  { id: "report_dashboard", label: "產出報表", mean: 2.07, cv: 0.09, share: 13, warn: false },
];

const EDGES = [
  ["載入股價", "特徵工程", "12500/s"],
  ["載入總經", "特徵工程", "400/s"],
  ["特徵工程", "回測模型", "12000/s"],
  ["回測模型", "產出報表", "350/s"],
  ["產出報表", "特徵工程", "10/s 回饋"],
];

const HOURS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];

const SERIES: Record<string, number[]> = {
  etl_load_quotes: [1.25, 1.26, 1.1, 1.22, 1.31, 1.14, 1.31, 1.22, 1.27, 1.1, 1.15, 1.24],
  etl_load_macro: [0.34, 0.45, 0.4, 0.37, 0.42, 0.35, 0.43, 0.44, 0.35, 0.35, 0.37, 0.36],
  feat_engineering: [3.17, 2.98, 2.92, 3.49, 3.24, 2.99, 3.44, 3.52, 3.12, 3.17, 3.16, 3.63],
  model_backtest: [7.98, 8.5, 7.91, 9.51, 7.8, 15.37, 15.9, 9.64, 8.15, 9.05, 9.84, 7.82],
  report_dashboard: [2.25, 1.8, 2.19, 1.79, 2.39, 2.17, 2.02, 2.15, 1.84, 2.01, 2.19, 2.02],
};

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const BASELINE = Object.fromEntries(Object.entries(SERIES).map(([id, values]) => [id, median(values)]));

type HourScan = {
  hour: string;
  path: number;
  lamp: "GREEN" | "YELLOW" | "RED";
  hits: { id: string; label: string; sec: number; ratio: number }[];
};

function scanHour(index: number): HourScan {
  const quotes = SERIES.etl_load_quotes[index];
  const macro = SERIES.etl_load_macro[index];
  const feat = SERIES.feat_engineering[index];
  const backtest = SERIES.model_backtest[index];
  const report = SERIES.report_dashboard[index];
  const path = Math.max(quotes, macro) + feat + backtest + report;
  const hits = NODES.flatMap((node) => {
    const sec = SERIES[node.id][index];
    const ratio = sec / BASELINE[node.id];
    return ratio > 1.5 ? [{ id: node.id, label: node.label, sec, ratio }] : [];
  });
  const lamp = path > 21 || hits.length > 0 ? "RED" : path > 18 ? "YELLOW" : "GREEN";
  return { hour: HOURS[index], path, lamp, hits };
}

const WATCH = HOURS.map((_, index) => scanHour(index));

const REGIONS = [
  { name: "全球", index: "MSCI ACWI", etf: "ACWI", div: 1.61, pe: 20.82, fwd: 15.64, pbv: 3.71 },
  { name: "已開發", index: "MSCI World", etf: "URTH", div: 1.54, pe: 22.29, fwd: 17.38, pbv: 4.06 },
  { name: "新興", index: "MSCI EM", etf: "EEM", div: 2.19, pe: 13.68, fwd: 8.7, pbv: 2.2 },
  { name: "台灣", index: "MSCI Taiwan", etf: "EWT", div: 1.44, pe: 27.46, fwd: 16.5, pbv: 5.56 },
  { name: "全球含小型", index: "MSCI ACWI IMI", etf: "—", div: 1.66, pe: 21.04, fwd: 15.59, pbv: 3.38 },
];

const UNIVERSE = [
  ["S&P 500", "MSCI USA", "SPY"],
  ["NASDAQ-100", "USA Growth", "QQQ"],
  ["Dow Jones", "—", "DIA"],
  ["Russell 2000", "USA Small", "IWM"],
  ["ACWI", "MSCI ACWI", "ACWI"],
  ["World", "MSCI World", "URTH"],
  ["EAFE", "MSCI EAFE", "EFA"],
  ["EM", "MSCI EM", "EEM"],
  ["日本", "MSCI Japan", "EWJ"],
  ["香港", "MSCI HK", "EWH"],
  ["台股", "MSCI Taiwan", "EWT"],
  ["台灣50", "近似", "0050"],
  ["韓國", "MSCI Korea", "EWY"],
  ["英國", "MSCI UK", "EWU"],
  ["德國", "MSCI Germany", "EWG"],
  ["法國", "MSCI France", "EWQ"],
  ["澳洲", "MSCI Australia", "EWA"],
  ["中國", "MSCI China", "FXI"],
  ["印度", "MSCI India", "INDA"],
  ["巴西", "MSCI Brazil", "EWZ"],
  ["加拿大", "MSCI Canada", "EWC"],
];

const SPX = [
  ["2026-11-22", "17.1", "19.8", "19.1", "—", "—"],
  ["2026-11-05", "17.7", "19.8", "19.1", "415.82", "—"],
  ["2026-06-12", "20.1", "19.9", "19.0", "—", "—"],
  ["2025-12-31", "22.0", "—", "—", "—", "5.39"],
];

const ETF = Array.from({ length: 20 }, (_, index) => {
  const code = `009${80 + index}A`;
  return code;
});

const STAGES = [
  ["一", "破冰進場", "首度佈局 · 分批建倉"],
  ["二", "乘勝追擊", "順勢加碼 · 強勢重壓 · 逢低承接"],
  ["三", "動態平衡", "超額 · 基準 · 欠額配置"],
  ["四", "高檔防禦", "逢高減碼 · 獲利調節 · 降險減持"],
  ["五", "決絕離場", "獲利清倉 · 停損砍倉"],
];

const TIERS = [
  ["T0", "防禦/低波", "SHV · BIL · AGG · GLD"],
  ["T1", "核心市值", "SPY · VOO · QQQ · IWM"],
  ["T2", "主題/區域", "XLK · SMH · EWT · EEM"],
  ["T3", "商品", "USO · UNG · GLD · DBC"],
  ["T4", "槓桿反向", "TQQQ · SQQQ · SOXL · UVXY"],
  ["T4+", "加密", "IBIT · ETHA · BITU"],
];

const SCANS = [
  ["twse_stock_day_*.duckdb", "日 OHLCV"],
  ["sitca_etf_profile_*.parquet", "規模 / 費率 / 配息"],
  ["mops_holdings_*.parquet", "前十大持股"],
  ["yfinance_target_*.parquet", "YF 目標價"],
  ["factset_target_*.parquet", "FS 目標價"],
  ["twse_inst3_*.duckdb", "三大法人"],
];

export function HubDesk() {
  const [face, setFace] = useState<Face>("flow");
  const [node, setNode] = useState(NODES[2].id);
  const [hour, setHour] = useState(0);
  const [auto, setAuto] = useState(true);
  const current = NODES.find((item) => item.id === node) ?? NODES[0];
  const watch = WATCH[hour];
  const alerts = WATCH.filter((item) => item.lamp !== "GREEN");

  useEffect(() => {
    if (face !== "flow" || !auto) return;
    const timer = window.setInterval(() => setHour((index) => (index + 1) % HOURS.length), 1400);
    return () => window.clearInterval(timer);
  }, [face, auto]);

  return (
    <div className="border-t border-line">
      <div className="flex gap-1 overflow-x-auto border-b border-line px-[9px] py-[5px]">
        {FACES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFace(item.id)}
            className={`h-7 shrink-0 border px-2 text-xs ${face === item.id ? "border-ink bg-ink text-paper" : "border-line"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {face === "flow" && (
        <div className="via-stack">
          <div className="via-flow">
            {NODES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setNode(item.id)}
                className={`border px-[9px] py-[7px] text-left ${node === item.id ? "border-ink bg-soft" : "border-line bg-paper"}`}
              >
                <p className="font-mono text-[8px] tracking-widest text-mute">{item.layer}</p>
                <p className="font-display text-sm font-extrabold">{item.label}</p>
                <p className="font-mono text-[10px] text-mute">
                  {item.rate}
                  {watch.hits.some((hit) => hit.id === item.id) ? " · 告警" : ""}
                </p>
              </button>
            ))}
          </div>
          <section className="border border-line">
            <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">{current.label}</h3>
            <p className="px-[9px] py-[5px] font-mono text-[10px] text-ink-2">{current.api}</p>
            <p className="px-[9px] pb-[7px] font-mono text-[10px] text-mute">{current.io}</p>
          </section>
          <section className="border border-line">
            <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-[9px] py-[5px]">
              <h3 className="font-display text-sm font-extrabold">
                效能監控
                <span className={`ml-2 font-mono text-[10px] ${watch.lamp === "RED" ? "text-up" : watch.lamp === "YELLOW" ? "text-amber" : "text-down"}`}>
                  {watch.hour} · {watch.lamp} · {watch.path.toFixed(1)}s
                </span>
              </h3>
              <button type="button" onClick={() => setAuto((value) => !value)} className="h-7 border border-line px-2 font-mono text-[10px]">
                {auto ? "暫停" : "播放"}
              </button>
            </header>
            <div className="grid grid-cols-6 gap-1 px-[9px] py-[7px] sm:grid-cols-12">
              {WATCH.map((item, index) => (
                <button
                  key={item.hour}
                  type="button"
                  onClick={() => {
                    setHour(index);
                    setAuto(false);
                  }}
                  className={`border px-1 py-1 font-mono text-[10px] ${hour === index ? "border-ink" : "border-line"} ${item.lamp === "RED" ? "text-up" : "text-down"}`}
                >
                  {item.hour.slice(0, 2)}
                </button>
              ))}
            </div>
            <ul className="border-t border-line">
              {alerts.map((item) => (
                <li key={item.hour} className="px-[9px] py-[5px] font-mono text-[10px] text-ink-2">
                  {item.hour} · 路徑 {item.path.toFixed(1)}s · {item.hits.map((hit) => `${hit.label} ${hit.sec.toFixed(1)}s ×${hit.ratio.toFixed(2)}`).join(" · ")}
                </li>
              ))}
            </ul>
            <p className="px-[9px] py-[7px] text-[10.5px] leading-snug text-mute">
              規則：節點耗時超過該節點 12 小時中位的 1.5 倍，或路徑超過 21s，記紅。路徑超過 18s 記黃。中位不是均值，所以回測的兩根尖峰不會把自己的門檻抬高。
            </p>
          </section>
          <section className="border border-line">
            <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">
              12 時段耗時 <span className="font-mono text-[8px] font-semibold tracking-widest text-mute">09:00–20:00 · 關鍵路徑均值 16.3s</span>
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-ink font-mono text-[8px] tracking-widest text-mute">
                  <th className="px-[9px] py-[5px] text-left">節點</th>
                  <th className="px-[9px] py-[5px] text-right">均值 s</th>
                  <th className="px-[9px] py-[5px] text-right">CV</th>
                  <th className="px-[9px] py-[5px] text-left">路徑佔比</th>
                </tr>
              </thead>
              <tbody>
                {PERF.map((row) => (
                  <tr key={row.id} className="border-b border-soft">
                    <td className={`px-[9px] py-[5px] ${row.warn ? "text-up" : ""}`}>{row.label}</td>
                    <td className="px-[9px] py-[5px] text-right font-mono">{row.mean.toFixed(2)}</td>
                    <td className="px-[9px] py-[5px] text-right font-mono">{row.cv.toFixed(2)}</td>
                    <td className="px-[9px] py-[5px]">
                      <span className="inline-block h-1.5 bg-soft align-middle" style={{ width: 72 }}>
                        <span className={`block h-1.5 ${row.warn ? "bg-up" : "bg-blue"}`} style={{ width: `${row.share}%` }} />
                      </span>
                      <span className="ml-1 font-mono text-[10px] text-mute">{row.share}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-[9px] py-[7px] text-[10.5px] leading-snug text-ink-2">
              總經與股價並行，關鍵路徑不計總經。回測卡片寫 8.7s，那是平穩時段；含 14:00–15:00 的均值是 9.79s，這兩小時走到 15.4s 與 15.9s，路徑拉到 22.7s。標註流量 12000/s 對 350/s 是設計權重，和這組耗時不是同一批列數。
            </p>
          </section>
          <ul className="grid gap-1">
            {EDGES.map(([from, to, rate]) => (
              <li key={`${from}-${to}`} className="grid grid-cols-[1fr_auto_1fr_auto] items-baseline gap-2 font-mono text-[10px]">
                <span>{from}</span>
                <span className="text-mute">→</span>
                <span>{to}</span>
                <span className="text-blue">{rate}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {face === "index" && (
        <div className="via-stack">
          <p className="font-mono text-[10px] text-mute">
            擷取引擎快照。MSCI Factsheet 2026-10-30。價格例 2026-11-30：SPY 732.92 · QQQ 658.15 · 0050 96.90。ACWI 與 EWT 當日價格空。不是這張台即時重抓。
          </p>
          <div className="via-pair">
            <section className="border border-line px-[9px] py-[7px] font-mono text-[10px] leading-relaxed text-ink-2">
              <p>AUM = 流通單位 × 收盤 · DERIVED</p>
              <p>流量 = ΔAUM − 價格貢獻 · DERIVED</p>
              <p>預估盈餘 = 價格 / Forward PE · DERIVED</p>
            </section>
            <section className="border border-line px-[9px] py-[7px] text-[10.5px] leading-snug text-ink-2">
              三軸：SPY、QQQ 為 DOMINANT，動能 NEGATIVE，溫度 OVERHEATED，綜合 NEUTRAL。EWT、EWY、EWG 落在 IGNORE 與 ROTATING_OUT。缺 Forward PE 的標的進 WATCHLIST。
            </section>
          </div>
          <section className="overflow-x-auto border border-line">
            <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">區域估值 · 相對 ACWI</h3>
            <table className="w-full min-w-[36rem] text-xs">
              <thead>
                <tr className="border-b-2 border-ink bg-paper-2 font-mono text-[8px] tracking-widest text-mute">
                  <th className="px-[9px] py-[5px] text-left">區域</th>
                  <th className="px-[9px] py-[5px] text-left">指數</th>
                  <th className="px-[9px] py-[5px] text-right">殖利率</th>
                  <th className="px-[9px] py-[5px] text-right">PE</th>
                  <th className="px-[9px] py-[5px] text-right">Fwd</th>
                  <th className="px-[9px] py-[5px] text-right">P/BV</th>
                  <th className="px-[9px] py-[5px] text-right">Fwd 折價</th>
                </tr>
              </thead>
              <tbody>
                {REGIONS.map((row) => {
                  const gap = row.fwd / REGIONS[0].fwd - 1;
                  return (
                    <tr key={row.index} className="border-b border-soft">
                      <td className="px-[9px] py-[5px]">{row.name}</td>
                      <td className="px-[9px] py-[5px] font-mono text-[10px]">{row.index}</td>
                      <td className="px-[9px] py-[5px] text-right font-mono">{row.div.toFixed(2)}%</td>
                      <td className="px-[9px] py-[5px] text-right font-mono">{row.pe.toFixed(2)}</td>
                      <td className="px-[9px] py-[5px] text-right font-mono">{row.fwd.toFixed(2)}</td>
                      <td className="px-[9px] py-[5px] text-right font-mono">{row.pbv.toFixed(2)}</td>
                      <td className={`px-[9px] py-[5px] text-right font-mono ${gap < 0 ? "text-down" : gap > 0 ? "text-up" : ""}`}>
                        {gap === 0 ? "基準" : `${gap > 0 ? "+" : ""}${(gap * 100).toFixed(0)}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <div className="via-pair">
            <section className="border border-line">
              <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">追蹤宇宙</h3>
              <ul className="grid grid-cols-2">
                {UNIVERSE.map(([name, msci, etf]) => (
                  <li key={etf + name} className="grid grid-cols-[1fr_auto] gap-2 border-b border-soft px-[9px] py-[5px] text-xs">
                    <span className="truncate">{name}<span className="ml-1 font-mono text-[10px] text-mute">{msci}</span></span>
                    <span className="font-mono">{etf}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="overflow-x-auto border border-line">
              <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">S&P 500 · FactSet</h3>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-ink font-mono text-[8px] tracking-widest text-mute">
                    <th className="px-[9px] py-[5px] text-left">日期</th>
                    <th className="px-[9px] py-[5px] text-right">Fwd</th>
                    <th className="px-[9px] py-[5px] text-right">5Y</th>
                    <th className="px-[9px] py-[5px] text-right">10Y</th>
                    <th className="px-[9px] py-[5px] text-right">EPS</th>
                    <th className="px-[9px] py-[5px] text-right">PBR</th>
                  </tr>
                </thead>
                <tbody>
                  {SPX.map((row) => (
                    <tr key={row[0]} className="border-b border-soft">
                      {row.map((cell, index) => (
                        <td key={row[0] + index} className={`px-[9px] py-[5px] font-mono ${index ? "text-right" : "text-left"}`}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-[9px] py-[7px] text-[10.5px] text-mute">PBR 約 5.5–5.7 來自 Multpl，不是 FactSet 日頻。免費來源沒有完整歷史 shares，流量代理目前接近 0。</p>
            </section>
          </div>
        </div>
      )}

      {face === "etf" && (
        <div className="via-stack">
          <p className="font-mono text-[10px] text-mute">矩陣樣本宇宙。不是即時報價。來源 TWSE · TPEX · SITCA · MOPS · yfinance · FactSet · FRED。</p>
          <ul className="grid grid-cols-2 gap-[9px] sm:grid-cols-4 lg:grid-cols-5">
            {ETF.map((code) => (
              <li key={code} className="border border-line bg-paper px-[9px] py-[5px] font-mono text-xs">{code}</li>
            ))}
          </ul>
          <div className="via-pair">
            <section className="border border-line">
              <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">經理人動作</h3>
              <ul>
                {STAGES.map(([num, name, acts]) => (
                  <li key={num} className="grid grid-cols-[1.5rem_5rem_minmax(0,1fr)] gap-2 border-b border-soft px-[9px] py-[5px] text-xs">
                    <span className="font-mono text-mute">{num}</span>
                    <span>{name}</span>
                    <span className="text-mute">{acts}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="border border-line">
              <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">資料夾掃描樣式</h3>
              <ul>
                {SCANS.map(([pat, use]) => (
                  <li key={pat} className="grid gap-0 border-b border-soft px-[9px] py-[5px]">
                    <span className="font-mono text-[10px]">{pat}</span>
                    <span className="text-[10px] text-mute">{use}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {face === "money" && (
        <div className="via-stack">
          <p className="font-mono text-[10px] text-mute">指數 · 族群 · 宇宙。隱含指數總流是放大推估，不是全市場真值。T-1 才可用籌碼。</p>
          <table className="w-full border border-line bg-paper text-xs">
            <thead>
              <tr className="border-b-2 border-ink bg-paper-2 font-mono text-[8px] tracking-widest text-mute">
                <th className="px-[9px] py-[5px] text-left">層</th>
                <th className="px-[9px] py-[5px] text-left">角色</th>
                <th className="px-[9px] py-[5px] text-left">代表</th>
              </tr>
            </thead>
            <tbody>
              {TIERS.map(([tier, role, names]) => (
                <tr key={tier} className="border-b border-soft">
                  <td className="px-[9px] py-[5px] font-mono">{tier}</td>
                  <td className="px-[9px] py-[5px]">{role}</td>
                  <td className="px-[9px] py-[5px] font-mono text-[10px] text-mute">{names}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {face === "vcgc" && (
        <div className="via-stack">
          <section className="border border-line px-[9px] py-[7px]">
            <p className="font-mono text-[8px] tracking-widest text-down">ZIP SHA 吻合</p>
            <p className="font-display text-sm font-extrabold">VCGC_MultiMatrix_Resilience_v0194</p>
            <p className="font-mono text-[10px] text-mute">4f1b0307c01f · 引擎 CGC_MDL149 v0194 · 參照 v0193 只讀</p>
          </section>
          <ul className="grid gap-1 font-mono text-[10px] text-ink-2">
            <li>先進入 via_vcgc_0194，再驗套件。環境不過就不安裝。</li>
            <li>selftest、resilience-test 過了才掃描。</li>
            <li>安裝只接受原生 v0192 / v0193 / v0194。不改名、不合併。</li>
            <li>workers 1–4。監看與掃描共用同一個上限。</li>
          </ul>
        </div>
      )}
    </div>
  );
}

export type BoardPane = "group" | "mkt" | "flow" | "macro";

const CATS = ["all", "指數 benchmark", "美股主題ETF", "台股主題族群", "GICS 產業"] as const;

function money(value: number): string {
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`;
  return `${sign}${(abs / 1e3).toFixed(1)}K`;
}

function Spark({ values }: { values: readonly number[] }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const d = values.map((value, index) => {
    const x = (index / Math.max(values.length - 1, 1)) * 64;
    const y = 14 - ((value - min) / Math.max(max - min, 1)) * 12;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 64 16" className="h-4 w-[4.6rem]" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

function EngineBar({ engine, onEngine }: { engine: EngineParams; onEngine: (patch: Partial<EngineParams>) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1 px-3 py-1">
      <span className="font-mono text-[10px] text-mute">SYNCHRONIZER</span>
      <label className="font-mono text-[10px] text-mute">
        κ
        <input
          aria-label="kappa 只登錄，不重算 FIS"
          title="FIS = 100·tanh(z/κ)。快照沒有 z，改這個數不改表上的 FIS"
          type="number"
          min={0.5}
          max={4}
          step={0.1}
          value={engine.kappa}
          onChange={(event) => onEngine({ kappa: Number(event.target.value) })}
          className="ml-1 h-6 w-14 border border-line bg-paper px-1 text-ink"
        />
      </label>
      {(["all", "T1", "T4"] as const).map((tier) => (
        <button key={tier} type="button" onClick={() => onEngine({ tier })} className={`h-6 border px-1.5 font-mono text-[10px] ${engine.tier === tier ? "border-ink bg-ink text-paper" : "border-line"}`}>{tier === "all" ? "全部證據" : tier}</button>
      ))}
      {CATS.map((cat) => (
        <button key={cat} type="button" onClick={() => onEngine({ cat })} className={`h-6 border px-1.5 font-mono text-[10px] ${engine.cat === cat ? "border-ink bg-ink text-paper" : "border-line"}`}>{cat === "all" ? "全部族群" : cat}</button>
      ))}
    </div>
  );
}

export function ForwardBoard({ pane, engine, onEngine }: { pane: BoardPane; engine: EngineParams; onEngine: (patch: Partial<EngineParams>) => void }) {
  const indexes = FIS_SNAPSHOT.indexes.filter((row) => engine.tier === "all" || row.tier.includes(engine.tier));
  const groups = FIS_SNAPSHOT.groups.filter((row) => engine.cat === "all" || row.cat === engine.cat);
  const extract = EXTRACT.filter((row) => pane !== "macro" || row.group.startsWith("J") || row.group.startsWith("L"));
  return (
    <section className="border-t border-line">
      <EngineBar engine={engine} onEngine={onEngine} />
      <header className="px-3 pb-2">
        <h3 className="font-display text-sm font-extrabold">
          {pane === "group" ? "族群輪動" : pane === "flow" ? "全球資金" : pane === "macro" ? "全球總經" : "大盤"}
        </h3>
        <p className="font-mono text-[10px] text-mute">
          SYNCHRONIZER 只對接、不重算。κ、證據、族群、營收粒度寫進 hub 指紋；按同步且完整內容變了才升版；短指紋只作提示，相同短碼仍須比對內容。κ 是 tanh 的分母，快照沒有 z，所以不回推 FIS。證據只篩指數列：T1 真實流，T4 合成估計。族群只篩輪動表。月營收在個股四圖：年度＝四季加總，季度＝單季，月＝0.31/0.34/0.35 拆月且三個月加總等於該季，不是 MOPS。
        </p>
      </header>
      {(pane === "mkt" || pane === "flow") && (
        <div className="via-mx overflow-x-auto text-xs">
          <div className="bg-paper-2 font-mono text-[10px] text-mute">
            <span>市場</span><span>指數</span><span>20日形狀</span><span className="num">FIS</span><span className="num">ETF 淨流</span><span className="num">隱含總流</span><span>證據</span>
          </div>
          {indexes.map((row) => (
            <div key={row.code + row.market}>
              <span>{row.market}</span>
              <span>{row.index}<span className="ml-1 font-mono text-[10px] text-mute">{row.code}</span></span>
              <span className="text-mute">—</span>
              <span className={`num font-mono ${row.fis >= 0 ? "text-up" : "text-down"}`}>{row.fis.toFixed(1)}</span>
              <span className="num font-mono">{money(row.net)}</span>
              <span className="num font-mono">{money(row.implied)}</span>
              <span className="font-mono text-[10px]">{row.tier}</span>
            </div>
          ))}
        </div>
      )}
      {pane === "group" && (
        <div className="via-mx overflow-x-auto text-xs">
          <div className="bg-paper-2 font-mono text-[10px] text-mute">
            <span>分類</span><span>族群</span><span>軌跡</span><span className="num">強度</span><span className="num">走勢 %</span><span className="num">方向</span><span>成員</span>
          </div>
          {groups.map((row) => (
            <div key={row.name}>
              <span>{row.cat}</span>
              <span>{row.name}</span>
              <Spark values={row.spark} />
              <span className="num font-mono">{row.intensity}</span>
              <span className={`num font-mono ${row.trend >= 0 ? "text-up" : "text-down"}`}>{row.trend.toFixed(1)}</span>
              <span className={`num font-mono ${row.dir > 0 ? "text-up" : row.dir < 0 ? "text-down" : ""}`}>{row.dir > 0 ? "流入" : row.dir < 0 ? "流出" : "平"}</span>
              <span className="font-mono text-[10px] text-mute">—</span>
            </div>
          ))}
        </div>
      )}
      {pane === "macro" && (
        <div className="overflow-x-auto text-xs">
          <table className="w-full">
            <thead>
              <tr className="border-b border-ink bg-paper-2 font-mono text-[10px] text-mute">
                <th className="px-2 py-1 text-left">#</th>
                <th className="px-2 py-1 text-left">小項目</th>
                <th className="px-2 py-1 text-left">標的</th>
                <th className="px-2 py-1 text-left">來源</th>
                <th className="px-2 py-1 text-left">證據</th>
                <th className="px-2 py-1 text-right">數值</th>
              </tr>
            </thead>
            <tbody>
              {extract.map((row) => (
                <tr key={row.n} className="border-b border-soft">
                  <td className="px-2 py-1 font-mono">{row.n}</td>
                  <td className="px-2 py-1">{row.item}</td>
                  <td className="px-2 py-1">{row.target}</td>
                  <td className="px-2 py-1">{row.source}</td>
                  <td className="px-2 py-1 font-mono">{row.tier}</td>
                  <td className="px-2 py-1 text-right font-mono text-mute">待接</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pane === "flow" && (
        <p className="px-3 py-2 font-mono text-[10px] text-mute">擷取登錄 {EXTRACT.length} 列，只增不減。全球資金用指數 FIS 快照，單位 B / M / K。覆蓋率與真值源留在登錄，不另造一組數字。</p>
      )}
    </section>
  );
}

