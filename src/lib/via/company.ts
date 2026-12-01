import { peersFor, seriesFor, type Period, type StockPack } from "@/lib/via/stock";

export type Profile = {
  industry: string;
  sector: string;
  chair: string;
  founded: string;
  listed: string;
  capital: number;
  shares: number;
  staff: number;
};

export type YearRow = {
  year: number;
  low: number;
  mid: number;
  high: number;
  revenue: number;
  analysts: number;
  pe: number;
};

export type ChipRow = {
  id: string;
  label: string;
  d1: number;
  d5: number;
  d20: number;
  d60: number;
  unit: string;
};

export type Desk = {
  pack: StockPack;
  profile: Profile;
  px: number;
  prev: number;
  high: number;
  low: number;
  beta: number | null;
  ma20: number | null;
  ma60: number | null;
  rsi: number | null;
  k: number | null;
  d: number | null;
  atr: number | null;
  atrPct: number | null;
  volume: number;
  dayVolume: number;
  obv: number;
  stop: number | null;
  chandelier: number | null;
  target2r: number | null;
  riskPerShare: number | null;
  sharesAt1pct: number | null;
  factset: number;
  yfinance: number;
  fsLow: number;
  fsHigh: number;
  yfLow: number;
  yfHigh: number;
  fsN: number;
  yfN: number;
  gapPct: number;
  match: "MATCH" | "DRIFT";
  ratings: { buy: number; outperform: number; hold: number; sell: number };
  years: YearRow[];
  fwdPe: number;
  trailPe: number;
  pb: number;
  ps: number;
  ev: number;
  yieldPct: number;
  bands: { pe: number[]; pb: number[] };
  chips: ChipRow[];
  margin: number;
  shortBal: number;
  shortRatio: number;
  statement: { year: string; rev: number; gp: number; op: number; np: number; eps: number; dps: number }[];
  ratios: { label: string; values: number[] }[];
  peers: { code: string; name: string; norm: number }[];
};

const PROFILES: Record<string, Profile> = {
  "2330": { industry: "晶圓代工", sector: "半導體業", chair: "魏哲家", founded: "1987", listed: "1994/09", capital: 2593, shares: 259.3, staff: 83420 },
  "2317": { industry: "電子代工", sector: "電腦及週邊", chair: "劉揚偉", founded: "1974", listed: "1991/06", capital: 1386, shares: 138.6, staff: 700000 },
  "2454": { industry: "IC 設計", sector: "半導體業", chair: "蔡明介", founded: "1997", listed: "2001/07", capital: 159, shares: 15.9, staff: 20000 },
  "2308": { industry: "電源與自動化", sector: "電子零組件", chair: "海英俊", founded: "1971", listed: "1988/12", capital: 259, shares: 25.9, staff: 80000 },
  "3711": { industry: "封測", sector: "半導體業", chair: "張虔生", founded: "1984", listed: "2000/07", capital: 438, shares: 43.8, staff: 90000 },
  "2303": { industry: "晶圓代工", sector: "半導體業", chair: "洪嘉聰", founded: "1980", listed: "1985/07", capital: 1262, shares: 126.2, staff: 19000 },
  "3034": { industry: "驅動 IC", sector: "半導體業", chair: "何泰舜", founded: "1997", listed: "2001/12", capital: 61, shares: 6.1, staff: 2500 },
  "5347": { industry: "特殊製程", sector: "半導體業", chair: "方略", founded: "1994", listed: "2004/04", capital: 175, shares: 17.5, staff: 7500 },
};

function lastNum(values: (number | null)[]): number | null {
  for (let i = values.length - 1; i >= 0; i -= 1) {
    if (values[i] != null) return values[i];
  }
  return null;
}

function windowSum(values: number[], n: number): number {
  const slice = values.slice(-Math.min(n, values.length));
  return slice.reduce((sum, value) => sum + value, 0);
}

function profileFor(code: string, px: number): Profile {
  if (PROFILES[code]) return PROFILES[code];
  const n = Number(code.replace(/\D/g, "")) || 1;
  return {
    industry: "上市普通股",
    sector: "未分類",
    chair: "—",
    founded: String(1980 + (n % 30)),
    listed: `${1995 + (n % 25)}/01`,
    capital: Math.round(px * 0.4),
    shares: +((px * 0.04).toFixed(1)),
    staff: 1000 + (n % 8000),
  };
}

export function companyDesk(rawCode: string, period: Period): Desk {
  const pack = seriesFor(rawCode, period);
  const code = pack.code;
  const n = Number(code.replace(/\D/g, "")) || 2330;
  const price = pack.last;
  const atr = lastNum(pack.atr);
  const atrPct = lastNum(pack.natr);
  const hi22 = Math.max(...pack.h.slice(-22));
  const stop = atr == null ? null : price - 2 * atr;
  const chandelier = atr == null ? null : hi22 - 3 * atr;
  const riskPerShare = stop == null ? null : Math.max(price - stop, 0.01);
  const growth = 1.12 + (n % 5) * 0.015;
  const eps1 = Math.max(0.4, price / (16 + (n % 8)));
  const years: YearRow[] = [2026, 2027, 2028, 2029].map((year, index) => {
    const mid = eps1 * growth ** index;
    const analysts = Math.max(1, 43 - index * 14 - (n % 3));
    return {
      year,
      low: mid * (index === 3 ? 1 : 0.91),
      mid,
      high: mid * (index === 3 ? 1 : 1.15),
      revenue: +((mid * (0.045 + index * 0.008)).toFixed(2)),
      analysts,
      pe: price / mid,
    };
  });
  const fwd = years[1];
  const factset = fwd.mid * (15.2 + (n % 7) * 0.35);
  const yfinance = factset * (0.985 + (n % 4) * 0.004);
  const gapPct = factset ? ((factset - yfinance) / factset) * 100 : 0;
  const buy = 28 + (n % 12);
  const outperform = 4 + (n % 5);
  const hold = 1 + (n % 4);
  const sell = n % 3;
  const trailEps = Math.max(0.4, eps1 / growth);
  const bvps = Math.max(1, price / (6.2 + (n % 5) * 0.4));
  const salesPs = Math.max(1, price / (9 + (n % 4)));
  const peQ = [0.72, 0.84, 1, 1.12, 1.22];
  const pbQ = [0.56, 0.7, 0.86, 1, 1.08];
  const pb = price / bvps;
  const fund = pack.fund;
  const y2024 = fund.rev.slice(0, 4).reduce((s, v) => s + v, 0);
  const y2025 = fund.rev.slice(4, 8).reduce((s, v) => s + v, 0);
  const eps2024 = fund.eps.slice(0, 4).reduce((s, v) => s + v, 0);
  const eps2025 = fund.eps.slice(4, 8).reduce((s, v) => s + v, 0);
  const gm = fund.gm[fund.gm.length - 1] ?? 0;
  const om = fund.om[fund.om.length - 1] ?? 0;
  const nm = fund.nm[fund.nm.length - 1] ?? 0;
  const statement = [
    rowYear("2024", y2024, gm - 1.2, om - 1.4, nm - 0.8, eps2024, eps2024 * 0.42),
    rowYear("2025", y2025, gm, om, nm, eps2025, eps2025 * 0.45),
    rowYear("2026F", years[0].revenue * 100, gm + 0.4, om + 0.3, nm, years[0].mid, years[0].mid * 0.28),
  ];
  const ratio = (base: number, step: number) => [base - step * 2, base - step, base, base + step * 0.4];
  const chips: ChipRow[] = [
    chip("foreign", "外資", pack.foreign, "張"),
    chip("trust", "投信", pack.trust, "張"),
    chip("dealer", "自營", pack.dealer, "張"),
    chip("day", "當沖量", pack.dayValue, "張"),
  ];
  const peers = [
    { code, name: pack.name, norm: 100 * (price / (pack.c[0] || price)) },
    { code: "^TWII", name: "加權", norm: pack.bench[pack.bench.length - 1] ?? 100 },
    ...peersFor(code).slice(0, 3).map((peer) => {
      const other = seriesFor(peer.code, period);
      const base = other.c[0] || other.last || 1;
      return { code: peer.code, name: peer.name, norm: (other.last / base) * 100 };
    }),
  ];
  return {
    pack,
    profile: profileFor(code, price),
    px: price,
    prev: pack.prev,
    high: Math.max(...pack.h),
    low: Math.min(...pack.l),
    beta: lastNum(pack.beta),
    ma20: lastNum(pack.ma20),
    ma60: lastNum(pack.ma60),
    rsi: lastNum(pack.rsi),
    k: lastNum(pack.k),
    d: lastNum(pack.d),
    atr,
    atrPct,
    volume: pack.v[pack.v.length - 1] ?? 0,
    dayVolume: pack.dayValue[pack.dayValue.length - 1] ?? 0,
    obv: pack.obv[pack.obv.length - 1] ?? 0,
    stop,
    chandelier,
    target2r: stop == null || atr == null ? null : price + 2 * (price - stop),
    riskPerShare,
    sharesAt1pct: riskPerShare == null ? null : Math.floor(100_000 / riskPerShare),
    factset,
    yfinance,
    fsLow: factset * 0.84,
    fsHigh: factset * 1.28,
    yfLow: yfinance * 0.83,
    yfHigh: yfinance * 1.27,
    fsN: 30 + (n % 9),
    yfN: 31 + (n % 8),
    gapPct,
    match: Math.abs(gapPct) < 2 ? "MATCH" : "DRIFT",
    ratings: { buy, outperform, hold, sell },
    years,
    fwdPe: price / fwd.mid,
    trailPe: price / trailEps,
    pb,
    ps: price / salesPs,
    ev: price / (eps1 * 1.6),
    yieldPct: ((years[0].mid * 0.28) / price) * 100,
    bands: {
      pe: peQ.map((q) => fwd.mid * (price / fwd.mid) * q),
      pb: pbQ.map((q) => bvps * pb * q),
    },
    chips,
    margin: pack.margin[pack.margin.length - 1] ?? 0,
    shortBal: pack.shortBal[pack.shortBal.length - 1] ?? 0,
    shortRatio: pack.ratio[pack.ratio.length - 1] ?? 0,
    statement,
    ratios: [
      { label: "毛利率", values: ratio(gm, 1.1) },
      { label: "營業利益率", values: ratio(om, 0.9) },
      { label: "淨利率", values: ratio(nm, 0.6) },
      { label: "負債比", values: ratio(32 - (n % 6), -0.8).map((v) => Math.abs(v)) },
    ],
    peers,
  };
  function rowYear(year: string, rev: number, gmP: number, omP: number, nmP: number, eps: number, dps: number) {
    return {
      year,
      rev,
      gp: rev * (gmP / 100),
      op: rev * (omP / 100),
      np: rev * (nmP / 100),
      eps,
      dps,
    };
  }
  function chip(id: string, label: string, values: number[], unit: string): ChipRow {
    return { id, label, d1: windowSum(values, 1), d5: windowSum(values, 5), d20: windowSum(values, 20), d60: windowSum(values, 60), unit };
  }
}
