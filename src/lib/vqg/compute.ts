export type Num = number | null;
export type RawRow = {
  trade_date: string; security_id: string; adj_open: number; adj_high: number; adj_low: number; adj_close: number;
  volume_shares?: Num; turnover_value?: Num; daytrade_volume_shares?: Num; daytrade_buy_value?: Num; daytrade_sell_value?: Num;
  volume_unit?: string | null; currency?: string | null; daytrade_counting_basis?: string | null; daytrade_value_basis?: string | null;
  price_basis_id?: string | null; benchmark_id?: string | null; benchmark_basis_id?: string | null;
  deduction_count?: number | null; benchmark_adj_close?: Num; source_id: string; available_at: string; revision_seq: number;
};
/** VQG calculation boundary. No fetching, chart code, TA-Lib, or hidden defaults. */
export const VQG_CONTRACT = "VQG.VAP/1";
export const VQG_FORMULA_REVISION = "VQG.CORE/0100-CANDIDATE";
export const VQG_PARAMS = Object.freeze({
  ma: [5, 10, 20, 30, 60, 120, 240], ema: [8, 12, 21, 26, 55],
  rsi: 14, macd: { fast: 12, slow: 26, signal: 9, histScale: 1 },
  kd: { period: 9, k: 3, d: 3, seed: 50, profile: "KD_TW_RMA" },
  rsiShort: 6, wma: 20, hma: 16, kama: { period: 10, fast: 2, slow: 30 },
  adx: { di: 14, period: 14 }, ichimoku: { conversion: 9, base: 26, spanB: 52, displacement: 26 },
  supertrend: { atr: 10, multiplier: 3 }, vwma: 20,
  bias: 12, cci: { period: 20, constant: 0.015 }, williams: 14, mom: 10, roc: 10,
  ao: { fast: 5, slow: 34 }, stochRsi: { period: 14, k: 3, d: 3 }, uo: { periods: [7, 14, 28], weights: [4, 2, 1] }, power: 13,
  keltner: { ema: 20, atr: 10, multiplier: 2 }, donchian: 20, sar: { initial: 0.02, step: 0.02, max: 0.2 },
  chandelier: { period: 22, atr: 22, multiplier: 3 }, mfi: 14, cmf: 20, force: 13,
  volatility: [20, 60, 252], beta: 252, cumulativeStart: 0,
  atr: 14, bb: { period: 20, multiplier: 2, ddof: 0 },
  annualSessions: 252, benchmark: { window: 252, minValid: 202, fallback: 120, fallbackMin: 96 },
});

const COMMON_SERIES = [
  ["rsi14", "RSI 漲跌力道", "VQG-D1-M001", "14 · Wilder · 平盤50"],
  ["macd_dif", "MACD 快慢差", "VQG-D1-T006", "12 / 26 / 9 · SMA種子"],
  ["macd_signal", "MACD 訊號線", "VQG-D1-T006", "9 EMA"],
  ["macd_hist", "MACD 動能柱", "VQG-D1-T006", "DIF−Signal · 1倍"],
  ["kd_k", "KD 區間位置 K", "VQG-D1-M002", "9 / 3 / 3 · TW RMA · 種子50"],
  ["kd_d", "KD 區間位置 D", "VQG-D1-M002", "9 / 3 / 3 · TW RMA"],
  ["atr14", "ATR 波動距離", "VQG-D1-V002", "14 · Wilder"],
  ["atr_pct", "ATR 相對波動%", "VQG-D1-V003", "100×ATR14/C"],
  ["adx14", "ADX 趨勢強度", "VQG-D1-T007", "14 / 14 · Wilder"],
  ["obv", "OBV 扣當沖量累積", "VQG-D1-F001", "0起算 · 缺量後停止累積"],
  ["mfi14", "MFI 扣當沖量價力道", "VQG-D1-F003", "14 · 平盤50"],
  ["cmf20", "CMF 收盤位置加權", "VQG-D1-F004", "20 · 扣當沖量"],
  ["volatility60", "60日年化波動%", "VQG-D1-R001", "樣本標準差 · √252"],
  ["beta252", "對市場敏感度", "VQG-D1-R002", "252日 · 同日配對報酬"],
  ["price_drawdown_pct", "個股價格回撤%", "PRICE_DRAWDOWN_PROXY", "價格序列參考；不是策略淨值MDD"],
  ["rsi_history_percentile", "RSI 歷史位置%", "BM01", "只用t−1以前252／120日"],
].map(([key, name, definition_id, parameters]) => ({ key, name, definition_id, parameters }));

const EXTRA_SERIES = [
  ...VQG_PARAMS.ma.map((n) => [`sma${n}`, `SMA ${n}日`, "VQG-D1-T001", `${n}`]),
  ...VQG_PARAMS.ema.map((n) => [`ema${n}`, `EMA ${n}日`, "VQG-D1-T002", `${n} / SMA種子`]),
  ["wma20", "WMA 加權均線", "VQG-D1-T003", "20"],
  ["hma16", "HMA 低延遲均線", "VQG-D1-T004", "16 / floor8 / floor4"],
  ["kama", "KAMA 自動調速均線", "VQG-D1-T005", "10 / 2 / 30"],
  ["di_plus", "DMI 正向", "VQG-D1-T007", "14 Wilder"],
  ["di_minus", "DMI 負向", "VQG-D1-T007", "14 Wilder"],
  ["ichimoku_conversion", "雲圖轉換線", "VQG-D1-T008", "9"],
  ["ichimoku_base", "雲圖基準線", "VQG-D1-T008", "26"],
  ["ichimoku_span_a", "雲圖先行A", "VQG-D1-T008", "9 / 26 →向後顯示26"],
  ["ichimoku_span_b", "雲圖先行B", "VQG-D1-T008", "52 →向後顯示26"],
  ["supertrend", "SuperTrend 波動跟隨", "VQG-D1-T009", "ATR10 ×3"],
  ["vwma20", "VWMA 扣當沖量加權", "VQG-D1-T010", "20"],
  ["rsi6", "RSI 短期力道", "VQG-D1-M001", "6 Wilder"],
  ["bias12", "BIAS 均線偏離%", "VQG-D1-M003", "12"],
  ["cci20", "CCI 典型價偏離", "VQG-D1-M004", "20 / 0.015"],
  ["williams14", "Williams 高低位置", "VQG-D1-M005", "14"],
  ["mom10", "MOM 價格變化", "VQG-D1-M006", "10"],
  ["roc10", "ROC 價格變動%", "VQG-D1-M007", "10"],
  ["ao", "AO 中間價快慢差", "VQG-D1-M008", "5 / 34"],
  ["stochrsi_k", "StochRSI K", "VQG-D1-M009", "14 / 14 / 3 / 3"],
  ["stochrsi_d", "StochRSI D", "VQG-D1-M009", "14 / 14 / 3 / 3"],
  ["uo", "UO 多週期動能", "VQG-D1-M010", "7 / 14 / 28"],
  ["bull_power", "Bull Power", "VQG-D1-M011", "13 EMA"],
  ["bear_power", "Bear Power", "VQG-D1-M011", "13 EMA"],
  ["bb_mid", "布林中軌", "VQG-D1-V001", "20 / 2σ / ddof0"],
  ["bb_upper", "布林上軌", "VQG-D1-V001", "20 / 2σ / ddof0"],
  ["bb_lower", "布林下軌", "VQG-D1-V001", "20 / 2σ / ddof0"],
  ["keltner_mid", "Keltner 中軌", "VQG-D1-V004", "EMA20 / ATR10 ×2"],
  ["keltner_upper", "Keltner 上軌", "VQG-D1-V004", "EMA20 / ATR10 ×2"],
  ["keltner_lower", "Keltner 下軌", "VQG-D1-V004", "EMA20 / ATR10 ×2"],
  ["donchian_upper", "Donchian 前期上軌", "VQG-D1-V005", "20 / 排除當日"],
  ["donchian_lower", "Donchian 前期下軌", "VQG-D1-V005", "20 / 排除當日"],
  ["sar", "SAR 加速追蹤", "VQG-D1-V006", "0.02 / 0.02 / 0.2"],
  ["chandelier_long", "Chandelier 多方停損參考", "VQG-D1-V007", "22 / ATR22 ×3 / 不鎖定"],
  ["chandelier_short", "Chandelier 空方停損參考", "VQG-D1-V007", "22 / ATR22 ×3 / 不鎖定"],
  ["force13", "Force 扣當沖價格推力", "VQG-D1-F005", "13 EMA"],
  ["accumulation_distribution", "A/D 量價累積（非騰落線）", "VQG-D1-F006", "0起算"],
  ["vwap_daily_proxy", "日VWAP 加權參考（非真實成本）", "VQG-D1-F002", "還原HLC3 × Vn / 本批起點"],
  ["volatility20", "20日年化波動%", "VQG-D1-R001", "樣本標準差 · √252"],
  ["volatility252", "252日年化波動%", "VQG-D1-R001", "樣本標準差 · √252"],
].map(([key, name, definition_id, parameters]) => ({ key, name, definition_id, parameters }));
export const VQG_SERIES = Object.freeze([...COMMON_SERIES, ...EXTRA_SERIES].map((row) => ({
  ...row, common: COMMON_SERIES.some((c) => c.key === row.key),
  category: row.definition_id.includes("-T") ? "趨勢" : row.definition_id.includes("-M") ? "動能" : row.definition_id.includes("-V") ? "波動／通道" : row.definition_id.includes("-F") ? "扣當沖量價" : "風險／比較",
})));

const finite = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const add = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const full = (xs: Num[]): xs is number[] => xs.every(finite);
const map2 = (a: Num[], b: Num[], f: (a: number, b: number) => Num) => a.map((v, i) => finite(v) && finite(b[i]) ? f(v, b[i]) : null);
const lag = (xs: Num[], n = 1) => xs.map((_, i) => i >= n ? xs[i - n] : null);

export function def_rolling(xs: Num[], n: number, fn: (window: number[]) => Num): Num[] {
  return xs.map((_, i) => { if (i + 1 < n) return null; const window = xs.slice(i - n + 1, i + 1); return full(window) ? fn(window) : null; });
}
export function def_sma(xs: Num[], n: number): Num[] { return def_rolling(xs, n, (w) => add(w) / n); }
export function def_ema(xs: Num[], n: number, alpha = 2 / (n + 1)): Num[] {
  let value: Num = null; let seed: number[] = [];
  return xs.map((x) => {
    if (!finite(x)) { value = null; seed = []; return null; }
    if (value === null) { seed.push(x); if (seed.length < n) return null; value = add(seed) / n; }
    else value += alpha * (x - value);
    return value;
  });
}
export function def_std(xs: number[], ddof = 1): Num {
  if (xs.length <= ddof) return null;
  const mean = add(xs) / xs.length;
  return Math.sqrt(add(xs.map((x) => (x - mean) ** 2)) / (xs.length - ddof));
}
export function def_wma(xs: Num[], n: number): Num[] { return def_rolling(xs, n, (w) => add(w.map((x, i) => x * (i + 1))) / (n * (n + 1) / 2)); }
export function def_returns(xs: Num[]): Num[] { return xs.map((x, i) => { const prev = xs[i - 1]; return i && finite(prev) && prev > 0 && finite(x) ? x / prev - 1 : null; }); }
export function def_rsi(close: number[], n: number = VQG_PARAMS.rsi): Num[] {
  const change = close.map((x, i) => i && finite(x) && finite(close[i - 1]) ? x - close[i - 1] : null);
  const gain = def_ema(change.map((x) => finite(x) ? Math.max(0, x) : null), n, 1 / n);
  const loss = def_ema(change.map((x) => finite(x) ? Math.max(0, -x) : null), n, 1 / n);
  return map2(gain, loss, (g, l) => g + l === 0 ? 50 : 100 * g / (g + l));
}
export function def_netTrading(row: RawRow) {
  const v = row.volume_shares, a = row.turnover_value;
  const dt = row.daytrade_volume_shares, buy = row.daytrade_buy_value, sell = row.daytrade_sell_value;
  const raw = row.deduction_count === 0;
  const normalized = row.daytrade_counting_basis === "PAIRED_SINGLE_SIDE" ? dt : row.daytrade_counting_basis === "BOTH_SIDES_COUNTED" && finite(dt) ? dt / 2 : null;
  const vn = raw && row.volume_unit === "SHARE" && finite(v) && finite(normalized) && v >= normalized && normalized >= 0 ? v - normalized : null;
  const dtValue = finite(buy) && finite(sell) && buy >= 0 && sell >= 0 ? (buy + sell) / 2 : null;
  const an = raw && row.currency === "TWD" && row.daytrade_value_basis === "BUY_SELL_SIDES" && finite(a) && finite(dtValue) && a >= dtValue ? a - dtValue : null;
  return { volume_net: vn, turnover_net: an };
}
export function def_causalPercentile(xs: Num[], policy = VQG_PARAMS.benchmark): Num[] {
  return xs.map((x, i) => {
    if (!finite(x)) return null;
    for (const [window, minValid] of [[policy.window, policy.minValid], [policy.fallback, policy.fallbackMin]]) {
      if (i < window) continue;
      const past = xs.slice(i - window, i).filter(finite);
      if (past.length < minValid) continue;
      return 100 * (past.filter((v) => v < x).length + past.filter((v) => v === x).length / 2) / past.length;
    }
    return null;
  });
}
export function def_covariance(xs: Num[], ys: Num[]): Num {
  if (xs.length !== ys.length || xs.length < 2 || !full(xs) || !full(ys)) return null;
  const a = add(xs) / xs.length, b = add(ys) / ys.length;
  return add(xs.map((x, i) => (x - a) * (ys[i] - b))) / (xs.length - 1);
}
export function def_beta(returns: Num[], market: Num[], n = VQG_PARAMS.beta): Num[] {
  return returns.map((_, i) => {
    if (i < n) return null;
    const x = returns.slice(i - n + 1, i + 1), y = market.slice(i - n + 1, i + 1);
    const cov = def_covariance(x, y), variance = def_covariance(y, y);
    return finite(cov) && finite(variance) && variance > 0 ? cov / variance : null;
  });
}
export function def_cumulative(xs: Num[], seed = VQG_PARAMS.cumulativeStart): Num[] {
  let current: Num = seed;
  return xs.map((x) => { current = finite(current) && finite(x) ? current + x : null; return current; });
}
export function def_sar(high: number[], low: number[], close: number[]): Num[] {
  const out: Num[] = close.map(() => null); if (close.length < 2) return out;
  let up = close[1] >= close[0], af: number = VQG_PARAMS.sar.initial, ep = up ? Math.max(high[0], high[1]) : Math.min(low[0], low[1]);
  let sar = up ? Math.min(low[0], low[1]) : Math.max(high[0], high[1]); out[1] = sar;
  for (let i = 2; i < close.length; i++) {
    sar += af * (ep - sar);
    sar = up ? Math.min(sar, low[i - 1], low[i - 2]) : Math.max(sar, high[i - 1], high[i - 2]);
    if ((up && low[i] < sar) || (!up && high[i] > sar)) { sar = ep; up = !up; ep = up ? high[i] : low[i]; af = VQG_PARAMS.sar.initial; }
    else if ((up && high[i] > ep) || (!up && low[i] < ep)) { ep = up ? high[i] : low[i]; af = Math.min(VQG_PARAMS.sar.max, af + VQG_PARAMS.sar.step); }
    out[i] = sar;
  }
  return out;
}
export function def_compute(rows: RawRow[]) {
  const p = VQG_PARAMS;
  const c = rows.map((r) => r.adj_close), h = rows.map((r) => r.adj_high), l = rows.map((r) => r.adj_low);
  if (!rows.length || !full(c) || !full(h) || !full(l)) throw new Error("調整後OHLC不完整");
  const net = rows.map(def_netTrading), v = net.map((r) => r.volume_net);
  const tp = c.map((x, i) => (x + h[i] + l[i]) / 3), mid = h.map((x, i) => (x + l[i]) / 2);
  const delta = c.map((x, i) => i ? x - c[i - 1] : null), returns = def_returns(c);
  const tr = h.map((x, i) => i ? Math.max(x - l[i], Math.abs(x - c[i - 1]), Math.abs(l[i] - c[i - 1])) : x - l[i]);
  const rma = (xs: Num[], n: number) => def_ema(xs, n, 1 / n), atr = (n: number) => rma(tr, n);
  const out: Record<string, Num[]> = { rsi6: def_rsi(c, p.rsiShort), rsi14: def_rsi(c), atr14: atr(p.atr) };
  for (const n of VQG_PARAMS.ma) out[`sma${n}`] = def_sma(c, n);
  for (const n of VQG_PARAMS.ema) out[`ema${n}`] = def_ema(c, n);
  out.wma20 = def_wma(c, p.wma);
  out.hma16 = def_wma(map2(def_wma(c, Math.floor(p.hma / 2)), def_wma(c, p.hma), (a, b) => 2 * a - b), Math.floor(Math.sqrt(p.hma)));
  let kama: Num = null;
  out.kama = c.map((x, i) => {
    if (i < p.kama.period - 1) return null;
    if (i === p.kama.period - 1) return kama = add(c.slice(0, p.kama.period)) / p.kama.period;
    const noise = add(c.slice(i - p.kama.period + 1, i + 1).map((z, j) => Math.abs(z - c[i - p.kama.period + j])));
    const er = noise ? Math.abs(x - c[i - p.kama.period]) / noise : 0;
    const sc = (er * (2 / (p.kama.fast + 1) - 2 / (p.kama.slow + 1)) + 2 / (p.kama.slow + 1)) ** 2;
    kama = (kama ?? x) + sc * (x - (kama ?? x)); return kama;
  });
  out.macd_dif = map2(def_ema(c, p.macd.fast), def_ema(c, p.macd.slow), (a, b) => a - b);
  out.macd_signal = def_ema(out.macd_dif, p.macd.signal);
  out.macd_hist = map2(out.macd_dif, out.macd_signal, (a, b) => (a - b) * p.macd.histScale);
  const hh9 = def_rolling(h, p.kd.period, (w) => Math.max(...w)), ll9 = def_rolling(l, p.kd.period, (w) => Math.min(...w));
  let k: number = p.kd.seed, d: number = p.kd.seed;
  out.kd_k = []; out.kd_d = [];
  c.forEach((x, i) => { if (i < p.kd.period - 1) { out.kd_k.push(null); out.kd_d.push(null); return; } const hi = hh9[i], lo = ll9[i]; if (!finite(hi) || !finite(lo)) { out.kd_k.push(null); out.kd_d.push(null); return; } const rsv = hi === lo ? 50 : 100 * (x - lo) / (hi - lo); k += (rsv - k) / p.kd.k; d += (k - d) / p.kd.d; out.kd_k.push(k); out.kd_d.push(d); });
  out.bias12 = map2(c, def_sma(c, p.bias), (x, ma) => (x / ma - 1) * 100);
  const tpma = def_sma(tp, p.cci.period);
  out.cci20 = tp.map((x, i) => { const mean = tpma[i]; if (i < p.cci.period - 1 || !finite(mean)) return null; const mad = add(tp.slice(i - p.cci.period + 1, i + 1).map((z) => Math.abs(z - mean))) / p.cci.period; return mad ? (x - mean) / (p.cci.constant * mad) : 0; });
  const high14 = def_rolling(h, p.williams, (w) => Math.max(...w)), low14 = def_rolling(l, p.williams, (w) => Math.min(...w));
  out.williams14 = c.map((x, i) => (() => { const hi = high14[i], lo = low14[i]; return finite(hi) && finite(lo) ? hi === lo ? -50 : -100 * (hi - x) / (hi - lo) : null; })());
  out.mom10 = map2(c, lag(c, p.mom), (a, b) => a - b); out.roc10 = map2(c, lag(c, p.roc), (a, b) => 100 * (a / b - 1));
  out.ao = map2(def_sma(mid, p.ao.fast), def_sma(mid, p.ao.slow), (a, b) => a - b);
  const rsil = def_rolling(out.rsi14, p.stochRsi.period, (w) => Math.min(...w)), rsih = def_rolling(out.rsi14, p.stochRsi.period, (w) => Math.max(...w));
  const stochrsi = out.rsi14.map((x, i) => (() => { const hi = rsih[i], lo = rsil[i]; return finite(x) && finite(hi) && finite(lo) ? hi === lo ? 50 : 100 * (x - lo) / (hi - lo) : null; })());
  out.stochrsi_k = def_sma(stochrsi, p.stochRsi.k); out.stochrsi_d = def_sma(out.stochrsi_k, p.stochRsi.d);
  const bp = c.map((x, i) => i ? x - Math.min(l[i], c[i - 1]) : null), uotr = h.map((x, i) => i ? Math.max(x, c[i - 1]) - Math.min(l[i], c[i - 1]) : null);
  const uor = p.uo.periods.map((n) => map2(def_rolling(bp, n, add), def_rolling(uotr, n, add), (a, b) => b ? a / b : 0.5));
  out.uo = c.map((_, i) => (() => { const xs = [uor[0][i], uor[1][i], uor[2][i]]; return full(xs) ? 100 * add(xs.map((v, j) => v * p.uo.weights[j])) / add(p.uo.weights) : null; })());
  const ema13 = def_ema(c, p.power); out.bull_power = map2(h, ema13, (a, b) => a - b); out.bear_power = map2(l, ema13, (a, b) => a - b);
  const sd20 = def_rolling(c, p.bb.period, (w) => def_std(w, p.bb.ddof)); out.bb_mid = def_sma(c, p.bb.period);
  out.bb_upper = map2(out.bb_mid, sd20, (a, b) => a + p.bb.multiplier * b); out.bb_lower = map2(out.bb_mid, sd20, (a, b) => a - p.bb.multiplier * b);
  out.atr_pct = map2(out.atr14, c, (a, b) => 100 * a / b);
  const atr10 = atr(p.supertrend.atr), keltnerAtr = atr(p.keltner.atr), ema20 = def_ema(c, p.keltner.ema); out.keltner_mid = ema20;
  out.keltner_upper = map2(ema20, keltnerAtr, (a, b) => a + p.keltner.multiplier * b); out.keltner_lower = map2(ema20, keltnerAtr, (a, b) => a - p.keltner.multiplier * b);
  out.donchian_upper = lag(def_rolling(h, p.donchian, (w) => Math.max(...w))); out.donchian_lower = lag(def_rolling(l, p.donchian, (w) => Math.min(...w)));
  out.sar = def_sar(h, l, c);
  const atr22 = atr(p.chandelier.atr); out.chandelier_long = map2(def_rolling(h, p.chandelier.period, (w) => Math.max(...w)), atr22, (a, b) => a - p.chandelier.multiplier * b); out.chandelier_short = map2(def_rolling(l, p.chandelier.period, (w) => Math.min(...w)), atr22, (a, b) => a + p.chandelier.multiplier * b);
  const plus = h.map((x, i) => i && x - h[i - 1] > l[i - 1] - l[i] && x > h[i - 1] ? x - h[i - 1] : 0);
  const minus = l.map((x, i) => i && l[i - 1] - x > h[i] - h[i - 1] && x < l[i - 1] ? l[i - 1] - x : 0);
  out.di_plus = map2(rma(plus, p.adx.di), atr(p.adx.di), (a, b) => b ? 100 * a / b : 0); out.di_minus = map2(rma(minus, p.adx.di), atr(p.adx.di), (a, b) => b ? 100 * a / b : 0);
  out.adx14 = rma(map2(out.di_plus, out.di_minus, (a, b) => a + b ? 100 * Math.abs(a - b) / (a + b) : 0), p.adx.period);
  const center = (n: number) => map2(def_rolling(h, n, (w) => Math.max(...w)), def_rolling(l, n, (w) => Math.min(...w)), (a, b) => (a + b) / 2);
  out.ichimoku_conversion = center(p.ichimoku.conversion); out.ichimoku_base = center(p.ichimoku.base); out.ichimoku_span_a = lag(map2(center(p.ichimoku.conversion), center(p.ichimoku.base), (a, b) => (a + b) / 2), p.ichimoku.displacement); out.ichimoku_span_b = lag(center(p.ichimoku.spanB), p.ichimoku.displacement);
  let upper: Num = null, lower: Num = null; let up = false;
  out.supertrend = c.map((x, i) => {
    if (!finite(atr10[i])) return null;
    const bu = mid[i] + p.supertrend.multiplier * atr10[i], bl = mid[i] - p.supertrend.multiplier * atr10[i], pu = upper, pl = lower;
    upper = pu === null || bu < pu || c[i - 1] > pu ? bu : pu;
    lower = pl === null || bl > pl || c[i - 1] < pl ? bl : pl;
    if (pu !== null) up = up ? !(x < lower) : x > upper;
    return up ? lower : upper;
  });
  out.vwma20 = map2(def_rolling(map2(c, v, (a, b) => a * b), p.vwma, add), def_rolling(v, p.vwma, add), (a, b) => b > 0 ? a / b : null);
  out.obv = def_cumulative(c.map((_, i) => { const vol = v[i], change = delta[i]; return finite(vol) ? i ? finite(change) ? Math.sign(change) * vol : null : 0 : null; }));
  const money = map2(tp, v, (a, b) => a * b);
  const pos = money.map((x, i) => i && finite(x) ? tp[i] > tp[i - 1] ? x : 0 : null), neg = money.map((x, i) => i && finite(x) ? tp[i] < tp[i - 1] ? x : 0 : null);
  out.mfi14 = map2(def_rolling(pos, p.mfi, add), def_rolling(neg, p.mfi, add), (a, b) => a + b ? 100 * a / (a + b) : 50);
  const mfm = c.map((x, i) => h[i] === l[i] ? 0 : (2 * x - l[i] - h[i]) / (h[i] - l[i]));
  const flow = map2(mfm, v, (a, b) => a * b);
  out.cmf20 = map2(def_rolling(flow, p.cmf, add), def_rolling(v, p.cmf, add), (a, b) => b > 0 ? a / b : null);
  out.force13 = def_ema(map2(delta, v, (a, b) => a * b), p.force); out.accumulation_distribution = def_cumulative(flow);
  out.vwap_daily_proxy = map2(def_cumulative(money), def_cumulative(v), (a, b) => b > 0 ? a / b : null);
  for (const n of p.volatility) out[`volatility${n}`] = def_rolling(returns, n, (w) => { const sigma = def_std(w); return sigma === null ? null : sigma * Math.sqrt(p.annualSessions) * 100; });
  const benchmarkIds = new Set(rows.map((r) => r.benchmark_id).filter((id) => typeof id === "string" && id.length > 0));
  const market = def_returns(rows.map((r) => benchmarkIds.size === 1 && r.benchmark_id && r.benchmark_basis_id === r.price_basis_id && finite(r.benchmark_adj_close) ? r.benchmark_adj_close : null));
  out.beta252 = def_beta(returns, market, p.beta);
  let peak = c[0]; out.price_drawdown_pct = c.map((x) => { peak = Math.max(peak, x); return (x / peak - 1) * 100; });
  out.rsi_history_percentile = def_causalPercentile(out.rsi14);
  return rows.map((row, i) => ({ trade_date: row.trade_date, adj_open: row.adj_open, adj_high: row.adj_high, adj_low: row.adj_low, adj_close: row.adj_close, volume_raw: row.volume_shares ?? null, turnover_raw: row.turnover_value ?? null, ...net[i], ...Object.fromEntries(Object.entries(out).map(([key, values]) => [key, finite(values[i]) ? values[i] : null])) }));
}
