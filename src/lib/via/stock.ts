/** Deterministic TW session generator. Same code and period always return the same bars. */

export type Period = "20D" | "60D" | "120D" | "240D";
export const PERIODS: Period[] = ["20D", "60D", "120D", "240D"];

export const SYMBOLS: { code: string; name: string; start: number }[] = [
  { code: "2330", name: "台積電", start: 980 },
  { code: "2317", name: "鴻海", start: 168 },
  { code: "2454", name: "聯發科", start: 1280 },
  { code: "2308", name: "台達電", start: 380 },
  { code: "3711", name: "日月光", start: 156 },
  { code: "2303", name: "聯電", start: 48 },
  { code: "3034", name: "聯詠", start: 540 },
  { code: "5347", name: "世界先進", start: 92 },
];

const PEERS: Record<string, { code: string; name: string }[]> = {
  "2330": [
    { code: "2303", name: "聯電" },
    { code: "5347", name: "世界先進" },
    { code: "6770", name: "力積電" },
    { code: "3034", name: "聯詠" },
    { code: "3711", name: "日月光" },
    { code: "2308", name: "台達電" },
  ],
};

export type Nums = (number | null)[];

export type StockPack = {
  code: string;
  name: string;
  dates: string[];
  o: number[];
  h: number[];
  l: number[];
  c: number[];
  v: number[];
  ma5: Nums;
  ma10: Nums;
  ma20: Nums;
  ma60: Nums;
  ma120: Nums;
  ma240: Nums;
  ema5: Nums;
  ema10: Nums;
  ema20: Nums;
  ema60: Nums;
  ema120: Nums;
  ema240: Nums;
  volMa: Nums;
  macd: number[];
  signal: number[];
  hist: number[];
  rsi: Nums;
  k: Nums;
  d: Nums;
  obv: number[];
  atr: Nums;
  natr: Nums;
  foreign: number[];
  trust: number[];
  dealer: number[];
  holdF: number[];
  holdT: number[];
  holdD: number[];
  margin: number[];
  shortBal: number[];
  ratio: number[];
  futNet: number[];
  dayRatio: number[];
  dayValue: number[];
  norm: number[];
  bench: number[];
  hv20: Nums;
  hv60: Nums;
  dd: number[];
  beta: Nums;
  corr: Nums;
  fx: number[];
  fxChg: number[];
  foreignCum: number[];
  last: number;
  prev: number;
  chg: number;
  chgPct: number;
  fund: { q: string[]; rev: number[]; yoy: number[]; gm: number[]; om: number[]; nm: number[]; eps: number[] };
};

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sma(values: number[], window: number): Nums {
  return values.map((_, index) => {
    if (index < window - 1) return null;
    let sum = 0;
    for (let k = index - window + 1; k <= index; k += 1) sum += values[k];
    return sum / window;
  });
}

function ema(values: number[], window: number): number[] {
  const k = 2 / (window + 1);
  const out = [values[0] ?? 0];
  for (let i = 1; i < values.length; i += 1) out.push(values[i] * k + out[i - 1] * (1 - k));
  return out;
}

function emaWarm(values: number[], window: number): Nums {
  const out: Nums = values.map(() => null);
  if (values.length < window || window < 1) return out;
  let seed = 0;
  for (let i = 0; i < window; i += 1) seed += values[i];
  let prev = seed / window;
  out[window - 1] = prev;
  const k = 2 / (window + 1);
  for (let i = window; i < values.length; i += 1) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function smaNull(values: Nums, window: number): Nums {
  return values.map((_, index) => {
    if (index < window - 1) return null;
    let sum = 0;
    let count = 0;
    for (let k = index - window + 1; k <= index; k += 1) {
      const value = values[k];
      if (value == null) return null;
      sum += value;
      count += 1;
    }
    return count ? sum / count : null;
  });
}

export function symbolName(code: string): string {
  return SYMBOLS.find((item) => item.code === code)?.name ?? code;
}

export function peersFor(code: string): { code: string; name: string }[] {
  if (PEERS[code]) return PEERS[code];
  return SYMBOLS.filter((item) => item.code !== code).slice(0, 6);
}

function sessions(count: number): string[] {
  const out: string[] = [];
  const cursor = new Date(Date.UTC(2026, 10, 27));
  while (out.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) out.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return out.reverse();
}

function sliceNull(values: Nums, start: number): Nums {
  return values.slice(start);
}

export function seriesFor(rawCode: string, period: Period): StockPack {
  const code = rawCode.replace(/\.TW$/i, "").trim() || "2330";
  const length = { "20D": 20, "60D": 60, "120D": 120, "240D": 240 }[period];
  const total = 480;
  const random = rng(Number(code.replace(/\D/g, "")) || 2330);
  const benchRandom = rng((Number(code.replace(/\D/g, "")) || 2330) + 97);
  const datesAll = sessions(total);
  const o: number[] = [];
  const h: number[] = [];
  const l: number[] = [];
  const c: number[] = [];
  const v: number[] = [];
  const benchAll: number[] = [];
  let price = SYMBOLS.find((item) => item.code === code)?.start ?? 80 + ((Number(code.replace(/\D/g, "")) || 2330) % 900);
  let bench = 18000;
  const foreign: number[] = [];
  const trust: number[] = [];
  const dealer: number[] = [];
  const holdF: number[] = [];
  const holdT: number[] = [];
  const holdD: number[] = [];
  const margin: number[] = [];
  const shortBal: number[] = [];
  const futNet: number[] = [];
  const dayRatio: number[] = [];
  const dayValue: number[] = [];
  let marginBal = 180000 + random() * 40000;
  let shortPos = 4000 + random() * 2000;
  let fut = 0;
  for (let i = 0; i < total; i += 1) {
    const open = price;
    const close = Math.max(1, open * (1 + (random() - 0.48) * 0.022));
    const high = Math.max(open, close) * (1 + random() * 0.008);
    const low = Math.min(open, close) * (1 - random() * 0.008);
    o.push(open);
    h.push(high);
    l.push(low);
    c.push(close);
    v.push(Math.round(12000 + random() * 90000));
    price = close;
    bench = Math.max(1000, bench * (1 + (benchRandom() - 0.49) * 0.012));
    benchAll.push(bench);
    foreign.push(Math.round((random() - 0.48) * 18000));
    trust.push(Math.round((random() - 0.47) * 4000));
    dealer.push(Math.round((random() - 0.5) * 2500));
    holdF.push(+(68 + Math.sin(i / 17) * 2.4 + (random() - 0.5) * 0.4).toFixed(2));
    holdT.push(+(1.2 + Math.sin(i / 23) * 0.3 + random() * 0.1).toFixed(2));
    holdD.push(+(0.4 + random() * 0.3).toFixed(2));
    marginBal = Math.max(20000, marginBal * (1 + (random() - 0.5) * 0.01));
    shortPos = Math.max(500, shortPos * (1 + (random() - 0.5) * 0.02));
    margin.push(Math.round(marginBal));
    shortBal.push(Math.round(shortPos));
    fut += (random() - 0.5) * 800;
    futNet.push(Math.round(fut));
    dayRatio.push(+(12 + random() * 28).toFixed(2));
    dayValue.push(Math.round(v[i] * (0.15 + random() * 0.25)));
  }
  const fxRng = rng(91001);
  let fxPx = 32.25;
  const fxAll: number[] = [];
  for (let i = 0; i < total; i += 1) {
    fxPx = Math.min(34.8, Math.max(29.2, fxPx + (fxRng() - 0.5) * 0.06));
    fxAll.push(+fxPx.toFixed(3));
  }
  const foreignCumAll = rebaseAt(cumulate(foreign), datesAll, "2026-01-01");
  const fxChgAll = fxAll.map((value, index) => (index === 0 ? 0 : +(value - fxAll[index - 1]).toFixed(4)));
  const start = total - length;
  const close = c.slice(start);
  const high = h.slice(start);
  const low = l.slice(start);
  const open = o.slice(start);
  const vol = v.slice(start);
  const benchPx = benchAll.slice(start);
  const base = close[0] || 1;
  const benchBase = benchPx[0] || 1;
  const norm = close.map((value) => (value / base) * 100);
  const benchN = benchPx.map((value) => (value / benchBase) * 100);
  let peak = close[0] || 1;
  const dd = close.map((value) => {
    peak = Math.max(peak, value);
    return (value / peak - 1) * 100;
  });
  const ma = (window: number) => sliceNull(sma(c, window), start);
  const rsiAll = rsi(c, 14);
  const kd = stoch(h, l, c, 9);
  const macdAll = ema(c, 12).map((value, index) => value - ema(c, 26)[index]);
  const signalAll = ema(macdAll, 9);
  const atrAll = atr(h, l, c, 14);
  const betaCorr = rollBeta(c, benchAll, 60);
  const ret = (arr: number[]) => arr.map((value, index) => (index === 0 ? 0 : value / arr[index - 1] - 1));
  const hv = (window: number) => {
    const r = ret(close);
    return close.map((_, index) => {
      if (index < window) return null;
      let sum = 0;
      for (let k = index - window + 1; k <= index; k += 1) sum += r[k];
      const mean = sum / window;
      let sq = 0;
      for (let k = index - window + 1; k <= index; k += 1) sq += (r[k] - mean) ** 2;
      return Math.sqrt(sq / window) * Math.sqrt(252) * 100;
    });
  };
  const last = close[close.length - 1] ?? 0;
  const prev = close[close.length - 2] ?? last;
  const fund = fundamentals(code);
  return {
    code,
    name: symbolName(code),
    dates: datesAll.slice(start),
    o: open,
    h: high,
    l: low,
    c: close,
    v: vol,
    ma5: ma(5),
    ma10: ma(10),
    ma20: ma(20),
    ma60: ma(60),
    ma120: ma(120),
    ma240: ma(240),
    ema5: emaWarm(c, 5).slice(start),
    ema10: emaWarm(c, 10).slice(start),
    ema20: emaWarm(c, 20).slice(start),
    ema60: emaWarm(c, 60).slice(start),
    ema120: emaWarm(c, 120).slice(start),
    ema240: emaWarm(c, 240).slice(start),
    volMa: sliceNull(sma(v, 20), start),
    macd: macdAll.slice(start),
    signal: signalAll.slice(start),
    hist: macdAll.slice(start).map((value, index) => value - signalAll[start + index]),
    rsi: sliceNull(rsiAll, start),
    k: sliceNull(kd.k, start),
    d: sliceNull(kd.d, start),
    obv: obv(c, v).slice(start),
    atr: sliceNull(atrAll, start),
    natr: sliceNull(atrAll.map((value, index) => (value == null ? null : (value / c[index]) * 100)), start),
    foreign: foreign.slice(start),
    trust: trust.slice(start),
    dealer: dealer.slice(start),
    holdF: holdF.slice(start),
    holdT: holdT.slice(start),
    holdD: holdD.slice(start),
    margin: margin.slice(start),
    shortBal: shortBal.slice(start),
    ratio: margin.slice(start).map((value, index) => (value ? (shortBal[start + index] / value) * 100 : 0)),
    futNet: futNet.slice(start),
    dayRatio: dayRatio.slice(start),
    dayValue: dayValue.slice(start),
    norm,
    bench: benchN,
    hv20: hv(20),
    hv60: hv(60),
    dd,
    beta: sliceNull(betaCorr.beta, start),
    corr: sliceNull(betaCorr.corr, start),
    fx: fxAll.slice(start),
    fxChg: fxChgAll.slice(start),
    foreignCum: foreignCumAll.slice(start),
    last,
    prev,
    chg: last - prev,
    chgPct: prev ? ((last - prev) / prev) * 100 : 0,
    fund,
  };
}

function rsi(close: number[], window: number): Nums {
  const out: Nums = close.map(() => null);
  if (close.length <= window) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= window; i += 1) {
    const delta = close[i] - close[i - 1];
    if (delta >= 0) gain += delta;
    else loss -= delta;
  }
  gain /= window;
  loss /= window;
  const score = (g: number, l: number) => (l === 0 ? 100 : 100 - 100 / (1 + g / l));
  out[window] = score(gain, loss);
  for (let i = window + 1; i < close.length; i += 1) {
    const delta = close[i] - close[i - 1];
    gain = (gain * (window - 1) + Math.max(delta, 0)) / window;
    loss = (loss * (window - 1) + Math.max(-delta, 0)) / window;
    out[i] = score(gain, loss);
  }
  return out;
}

function stoch(high: number[], low: number[], close: number[], window: number): { k: Nums; d: Nums } {
  const k: Nums = close.map((_, index) => {
    if (index < window - 1) return null;
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = index - window + 1; j <= index; j += 1) {
      hh = Math.max(hh, high[j]);
      ll = Math.min(ll, low[j]);
    }
    return hh === ll ? 50 : ((close[index] - ll) / (hh - ll)) * 100;
  });
  return { k, d: smaNull(k, 3) };
}

function atr(high: number[], low: number[], close: number[], window: number): Nums {
  const tr = high.map((value, index) => {
    if (index === 0) return value - low[index];
    return Math.max(value - low[index], Math.abs(value - close[index - 1]), Math.abs(low[index] - close[index - 1]));
  });
  return sma(tr, window);
}

function obv(close: number[], volume: number[]): number[] {
  const out = [0];
  for (let i = 1; i < close.length; i += 1) {
    const sign = Math.sign(close[i] - close[i - 1]);
    out.push(out[i - 1] + sign * volume[i]);
  }
  return out;
}

function rollBeta(stock: number[], bench: number[], window: number): { beta: Nums; corr: Nums } {
  const beta: Nums = [];
  const corr: Nums = [];
  for (let i = 0; i < stock.length; i += 1) {
    if (i < window) {
      beta.push(null);
      corr.push(null);
      continue;
    }
    let sa = 0;
    let sb = 0;
    let sab = 0;
    let saa = 0;
    let sbb = 0;
    const n = window;
    for (let k = i - window + 1; k <= i; k += 1) {
      const ra = stock[k] / stock[k - 1] - 1;
      const rb = bench[k] / bench[k - 1] - 1;
      sa += ra;
      sb += rb;
      sab += ra * rb;
      saa += ra * ra;
      sbb += rb * rb;
    }
    const va = saa / n - (sa / n) ** 2;
    const vb = sbb / n - (sb / n) ** 2;
    const cov = sab / n - (sa / n) * (sb / n);
    corr.push(va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : null);
    beta.push(vb > 1e-12 ? cov / vb : null);
  }
  return { beta, corr };
}

function fundamentals(code: string) {
  const random = rng((Number(code.replace(/\D/g, "")) || 1) + 777);
  const q: string[] = [];
  const rev: number[] = [];
  const gm: number[] = [];
  const om: number[] = [];
  const nm: number[] = [];
  const eps: number[] = [];
  let sales = 400 + random() * 500;
  for (let i = 0; i < 8; i += 1) {
    const year = 2024 + Math.floor(i / 4);
    const quarter = (i % 4) + 1;
    q.push(`${year}Q${quarter}`);
    sales *= 1 + (random() - 0.35) * 0.08;
    rev.push(+sales.toFixed(1));
    gm.push(+(42 + random() * 16).toFixed(2));
    om.push(+(28 + random() * 14).toFixed(2));
    nm.push(+(18 + random() * 12).toFixed(2));
    eps.push(+(6 + random() * 8).toFixed(2));
  }
  const yoy = rev.map((value, index) => (index < 4 ? 0 : ((value / rev[index - 4] - 1) * 100)));
  return { q, rev, yoy, gm, om, nm, eps };
}

export function cumulate(values: number[]): number[] {
  let sum = 0;
  return values.map((value) => {
    sum += value;
    return sum;
  });
}

/** Cumulative series shifted so the first session on or after `anchor` is 0. */
export function rebaseAt(values: number[], dates: string[], anchor: string): number[] {
  const index = dates.findIndex((date) => date >= anchor);
  const base = index < 0 ? 0 : values[index] ?? 0;
  return values.map((value) => value - base);
}
