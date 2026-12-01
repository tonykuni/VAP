import { useMemo, useState } from "react";
import { FlowBoard, PriceChart } from "@/components/via/resonance";
import { companyDesk, type Desk } from "@/lib/via/company";
import { PERIODS, SYMBOLS, type Period } from "@/lib/via/stock";
import type { Overlay, StockPrefs } from "@/lib/via/engine";

const FACES = [
  { id: "mkt", label: "市場" },
  { id: "tech", label: "技術面" },
  { id: "fund", label: "基本面" },
  { id: "cons", label: "共識面" },
  { id: "chip", label: "籌碼面" },
  { id: "audit", label: "驗證" },
] as const;

type Face = (typeof FACES)[number]["id"];

function num(value: number | null, digits = 2): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toLocaleString("zh-Hant", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function int(value: number | null): string {
  if (value == null || Number.isNaN(value)) return "—";
  return Math.round(value).toLocaleString("zh-Hant");
}

function signed(value: number, digits = 0): string {
  const body = digits === 0 ? int(value) : num(value, digits);
  return `${value > 0 ? "+" : ""}${body}`;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-paper px-[9px] py-[5px]">
      <p className="font-mono text-eb text-mute">{label}</p>
      <p className="font-mono text-base leading-tight text-ink">{value}</p>
      <p className="font-mono text-eb text-mute">{hint ?? ""}</p>
    </div>
  );
}

export function TwDesk({
  overlay,
  onStock,
}: {
  overlay: Overlay;
  onStock: (patch: Partial<StockPrefs>) => void;
}) {
  const [face, setFace] = useState<Face>("mkt");
  const desk = useMemo(
    () => companyDesk(overlay.stock.symbol, overlay.stock.period),
    [overlay.stock.symbol, overlay.stock.period],
  );
  const up = desk.px >= desk.prev;

  return (
    <div className="border-t border-line">
      <div className="flex flex-wrap items-end justify-between gap-1 px-[9px] py-[5px]">
        <div>
          <p className="font-mono text-eb tracking-widest text-mute">{desk.pack.code}.TW · {desk.profile.sector}</p>
          <p className="font-display text-lg font-extrabold leading-none">{desk.pack.name}</p>
          <p className={`font-mono text-sm ${up ? "text-up" : "text-down"}`}>
            {num(desk.px)} {up ? "▲" : "▼"} {signed(desk.px - desk.prev)} {signed(desk.prev ? ((desk.px - desk.prev) / desk.prev) * 100 : 0, 2)}%
          </p>
        </div>
        <p className="max-w-xs font-mono text-eb text-mute">
          昨收 {num(desk.prev)} · 高 {num(desk.high)} · 低 {num(desk.low)} · Beta {desk.beta == null ? "—" : num(desk.beta)}
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-y border-line px-[9px] py-[5px]">
        {SYMBOLS.map((item) => (
          <button
            key={item.code}
            type="button"
            onClick={() => onStock({ symbol: item.code })}
            className={`h-8 border px-2 font-mono text-xs ${overlay.stock.symbol === item.code ? "border-ink bg-ink text-paper" : "border-line"}`}
          >
            {item.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1 px-[9px] py-[5px]">
        {PERIODS.map((period) => (
          <button
            key={period}
            type="button"
            onClick={() => onStock({ period: period as Period })}
            className={`h-8 border px-2 font-mono text-xs ${overlay.stock.period === period ? "border-ink bg-soft" : "border-line"}`}
          >
            {period}
          </button>
        ))}
        <span className="ml-auto self-center font-mono text-eb text-mute">分頁不進指紋 · 代號與期間會</span>
      </div>

      <div className="flex gap-1 overflow-x-auto border-y border-line px-[9px] py-[5px]">
        {FACES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFace(item.id)}
            className={`h-8 shrink-0 border px-2 text-xs ${face === item.id ? "border-ink bg-ink text-paper" : "border-line"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {face === "mkt" && <Market />}
      {face === "tech" && <Tech desk={desk} />}
      {face === "fund" && <Fund desk={desk} />}
      {face === "cons" && <Consensus desk={desk} />}
      {face === "chip" && <Chips desk={desk} />}
      {face === "audit" && <Audit desk={desk} period={overlay.stock.period} />}
    </div>
  );
}

function Market() {
  const legs = [
    ["外資", 342.87],
    ["投信", 116.02],
    ["自營", 69.93],
  ] as const;
  const total = legs.reduce((sum, [, value]) => sum + value, 0);
  return (
    <div className="via-stack">
      <p className="font-mono text-[10px] text-mute">
        上市現貨 2026-11-30 收盤。來源為當日新聞轉述證交所統計，不是這張台重抓。個股籌碼是張，這裡是億元，不能相加。
      </p>
      <div className="via-metrics">
        <Stat label="加權指數" value="41,119.55" hint="+1,811.47 · +4.61%" />
        <Stat label="成交值" value="9,956 億" hint="櫃買 303.09 · +6.06%" />
        <Stat label="漲 / 跌 / 平" value="804 / 238 / 68" hint="上市家數" />
        <Stat label="三大法人" value={`+${total.toFixed(2)}`} hint="億元 · 同向買超" />
      </div>
      <section className="border border-line">
        <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">法人拆解 · 億元</h3>
        <table className="w-full text-xs">
          <tbody>
            {legs.map(([name, value]) => (
              <tr key={name} className="border-b border-soft">
                <td className="px-[9px] py-[5px]">{name}</td>
                <td className="px-[9px] py-[5px] text-right font-mono text-up">+{value.toFixed(2)}</td>
                <td className="px-[9px] py-[5px] text-right font-mono text-mute">{((value / total) * 100).toFixed(0)}%</td>
              </tr>
            ))}
            <tr className="border-b border-soft">
              <td className="px-[9px] py-[5px] text-mute">自營裡的避險</td>
              <td className="px-[9px] py-[5px] text-right font-mono">+65.67</td>
              <td className="px-[9px] py-[5px] text-right font-mono text-mute">自營的 94%</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="border border-line">
        <h3 className="border-b border-line px-[9px] py-[5px] font-display text-sm font-extrabold">微結構 · 三個時段</h3>
        <table className="w-full text-xs">
          <tbody>
            {[
              ["08:30–09:00", "開盤集合", "只收限價 ROD。成交價取最大量，再取靠近基準的價。"],
              ["09:00–13:25", "逐筆", "價格優先、時間優先。市價單優先於漲停買、跌停賣。可下 IOC、FOK。"],
              ["13:25–13:30", "收盤集合", "市價、IOC、FOK 退單。被動單堆在這一筆，不進盤中連續成交。"],
            ].map(([when, name, rule]) => (
              <tr key={when} className="border-b border-soft">
                <td className="px-[9px] py-[5px] font-mono text-[10px]">{when}</td>
                <td className="px-[9px] py-[5px]">{name}</td>
                <td className="px-[9px] py-[5px] text-mute">{rule}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-[9px] py-[7px] text-[10.5px] leading-snug text-ink-2">
          試算價偏離參考價超過 3.5%，撮合暫停 2 分鐘，改以集合成交後再回到逐筆，13:25 截止。盤中零股 09:10 起約每 5 秒集合，盤後零股 13:40–14:30，不進整張連續簿。1 張＝1,000 股。升降單位：未滿 10 元 0.01、10–50 為 0.05、50–100 為 0.1、100–500 為 0.5、500–1,000 為 1、1,000 以上為 5。
        </p>
      </section>
      <section className="border border-line px-[9px] py-[7px] text-[10.5px] leading-snug text-ink-2">
        11/30 最後一筆 2,714.66 億，占成交值 {((2714.66 / 9955.97) * 100).toFixed(1)}%。那一筆是收盤集合競價，當日又是 MSCI 調整生效，不能把它讀成 13:25 以前的連續買盤。外資當日買超 342.87 億，只補回前 10 日賣超 5,004.72 億的 6.85%。期貨淨空單仍 107,503 口。11/12 指數跌 1,165 點時，法人合計仍買超 51.6 億。指數方向、法人合計、收盤集合競價，是三件不同的事。
      </section>
    </div>
  );
}

function Tech({ desk }: { desk: Desk }) {
  const [pane, setPane] = useState<"tech" | "chip">("tech");
  const deducted = Math.max(desk.volume - desk.dayVolume, 0);
  const macd = desk.pack.macd.at(-1) ?? null;
  const hist = desk.pack.hist.at(-1) ?? null;
  return (
    <div className="via-stack">
      <header className="flex flex-wrap items-baseline justify-between gap-2 px-[9px] pt-[7px]">
        <h3 className="font-display text-sm font-extrabold">
          共振堆疊圖
          <span className="ml-2 font-mono text-[8px] font-semibold tracking-widest text-mute">
            {pane === "tech" ? "5 卡 · 同一時間索引 · 含 ATR" : "籌碼 1 卡 · 同一時間窗"}
          </span>
        </h3>
        <div className="flex gap-1">
          <button type="button" onClick={() => setPane("tech")} className={`h-7 border px-2 text-xs ${pane === "tech" ? "border-ink bg-ink text-paper" : "border-line"}`}>技術分析</button>
          <button type="button" onClick={() => setPane("chip")} className={`h-7 border px-2 text-xs ${pane === "chip" ? "border-ink bg-ink text-paper" : "border-line"}`}>籌碼分析</button>
        </div>
      </header>
      {pane === "tech" ? (
        <div className="grid gap-[9px]">
          <section className="border border-line">
            <header className="flex items-baseline justify-between border-b border-line px-[9px] py-[5px]">
              <h3 className="font-display text-sm font-extrabold">價格 · K 線 / MA / EMA</h3>
              <p className="font-mono text-eb text-mute">紅漲綠跌</p>
            </header>
            <div className="px-[9px] py-[7px]">
              <PriceChart pack={desk.pack} height={188} />
            </div>
          </section>
          <section className="border border-line">
            <header className="flex items-baseline justify-between border-b border-line px-[9px] py-[5px]">
              <h3 className="font-display text-sm font-extrabold">成交量 · 含當沖 / 扣除當沖</h3>
              <p className="font-mono text-eb text-mute">張</p>
            </header>
            <Spark values={desk.pack.v.slice(-48)} />
            <div className="via-metrics">
              <Stat label="總量" value={int(desk.volume)} />
              <Stat label="扣除當沖" value={int(deducted)} />
              <Stat label="當沖量" value={int(desk.dayVolume)} />
            </div>
          </section>
          <section className="grid gap-px bg-line sm:grid-cols-2">
            <div className="bg-paper px-[9px] py-[7px]">
              <h3 className="font-display text-sm font-extrabold">隨機指標</h3>
              <p className="font-mono text-eb text-mute">超買 80 / 超賣 20</p>
              <p className="mt-1 font-mono text-base">K {num(desk.k, 0)} · D {num(desk.d, 0)}</p>
            </div>
            <div className="bg-paper px-[9px] py-[7px]">
              <h3 className="font-display text-sm font-extrabold">左軸 MACD · 右軸 RSI</h3>
              <p className="font-mono text-eb text-mute">超買 70 / 超賣 30</p>
              <p className="mt-1 font-mono text-base">MACD {num(macd, 2)} · 柱 {num(hist, 2)} · RSI {num(desk.rsi, 1)}</p>
            </div>
          </section>
          <section className="border border-line p-[9px]">
            <h3 className="font-display text-sm font-extrabold">進出場防守位置</h3>
            <p className="font-mono text-eb text-mute">單筆虧損上限 1% · 觸及吊燈價出場。不是下單指令。</p>
            <dl className="mt-2 grid gap-1 font-mono text-xs sm:grid-cols-2">
              <Row k="ATR(14)" v={desk.atr == null ? "—" : `${num(desk.atr)} 元`} />
              <Row k="ATR %" v={desk.atrPct == null ? "—" : `${num(desk.atrPct)}%`} />
              <Row k="2×ATR 停損" v={num(desk.stop)} />
              <Row k="吊燈 22H−3ATR" v={num(desk.chandelier)} />
              <Row k="2R 目標" v={num(desk.target2r)} />
              <Row k="1% 風險部位" v={desk.sharesAt1pct == null ? "—" : `${int(desk.sharesAt1pct)} 股`} />
            </dl>
          </section>
        </div>
      ) : (
        <div className="grid gap-[9px]">
          <Chips desk={desk} />
          <section className="border border-line p-[9px]">
            <h3 className="font-display text-sm font-extrabold">三大法人買賣超</h3>
            <FlowBoard pack={desk.pack} flow={{ foreign: desk.pack.foreign, trust: desk.pack.trust, dealer: desk.pack.dealer }} flowLevel={false} />
          </section>
        </div>
      )}
    </div>
  );
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const w = 480;
  const h = 46;
  const gap = 1;
  const bar = (w - gap * (values.length - 1)) / values.length;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-full px-[9px]" role="img" aria-label="近端成交量">
      {values.map((value, index) => {
        const bh = (value / max) * (h - 2);
        return <rect key={index} x={index * (bar + gap)} y={h - bh} width={bar} height={bh} fill="#8f3d3d" />;
      })}
    </svg>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="via-kv">
      <dt className="text-mute">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Fund({ desk }: { desk: Desk }) {
  const p = desk.profile;
  const ratioYears = ["2023", "2024", "2025", "2026F"];
  return (
    <div className="via-stack">
      <section className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["產業", p.industry],
          ["成立 / 上市", `${p.founded} · ${p.listed}`],
          ["董事長", p.chair],
          ["股本 億元", num(p.capital, 0)],
          ["發行股數 億股", num(p.shares, 1)],
          ["員工", int(p.staff)],
        ].map(([label, value]) => (
          <div key={label} className="bg-paper px-[9px] py-[5px]">
            <p className="font-mono text-eb text-mute">{label}</p>
            <p className="text-sm">{value}</p>
          </div>
        ))}
      </section>
      <section className="overflow-x-auto border border-line">
        <h3 className="border-b border-line px-[9px] py-[5px] font-display text-base font-extrabold">評價分析表</h3>
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="font-mono text-eb text-mute">
            <tr className="border-b border-line text-left">
              <th className="px-[9px] py-[5px] font-medium">指標</th>
              <th className="px-[9px] py-[5px] font-medium">現值</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {[
              ["Forward P/E", desk.fwdPe],
              ["Trailing P/E", desk.trailPe],
              ["P/B", desk.pb],
              ["P/S", desk.ps],
              ["EV / EBITDA", desk.ev],
            ].map(([label, value]) => (
              <tr key={String(label)} className="border-b border-soft">
                <td className="px-[9px] py-[5px]">{label}</td>
                <td className="px-[9px] py-[5px]">{num(Number(value))}×</td>
              </tr>
            ))}
            <tr>
              <td className="px-[9px] py-[5px]">殖利率</td>
              <td className="px-[9px] py-[5px]">{num(desk.yieldPct)}%</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="overflow-x-auto border border-line">
        <h3 className="border-b border-line px-[9px] py-[5px] font-display text-base font-extrabold">年度損益</h3>
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="font-mono text-eb text-mute">
            <tr className="border-b border-line">
              <th className="px-[9px] py-[5px] text-left font-medium">項目</th>
              {desk.statement.map((row) => (
                <th key={row.year} className="px-[9px] py-[5px] text-right font-medium">{row.year}</th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono">
            {(
              [
                ["營業收入", "rev"],
                ["營業毛利", "gp"],
                ["營業利益", "op"],
                ["稅後淨利", "np"],
                ["EPS", "eps"],
                ["DPS", "dps"],
              ] as const
            ).map(([label, key]) => (
              <tr key={key} className="border-b border-soft">
                <td className="px-[9px] py-[5px]">{label}</td>
                {desk.statement.map((row) => (
                  <td key={row.year} className="px-[9px] py-[5px] text-right">{key === "eps" || key === "dps" ? num(row[key]) : int(row[key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="overflow-x-auto border border-line">
        <h3 className="border-b border-line px-[9px] py-[5px] font-display text-base font-extrabold">比率 · 族群</h3>
        <table className="w-full min-w-[32rem] text-sm">
          <thead className="font-mono text-eb text-mute">
            <tr className="border-b border-line">
              <th className="px-[9px] py-[5px] text-left font-medium">比率</th>
              {ratioYears.map((year) => (
                <th key={year} className="px-[9px] py-[5px] text-right font-medium">{year}</th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono">
            {desk.ratios.map((row) => (
              <tr key={row.label} className="border-b border-soft">
                <td className="px-[9px] py-[5px]">{row.label}</td>
                {row.values.map((value, index) => (
                  <td key={ratioYears[index]} className="px-[9px] py-[5px] text-right">{num(value, 1)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-col gap-[9px] px-[9px] py-[9px]">
          {desk.peers.map((peer) => (
            <li key={peer.code} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-2 font-mono text-xs">
              <span>{peer.name}</span>
              <span className="h-2 bg-soft">
                <span className="block h-2 bg-blue" style={{ width: `${Math.max(8, Math.min(100, peer.norm - 70))}%` }} />
              </span>
              <span className="text-right">{num(peer.norm, 0)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Consensus({ desk }: { desk: Desk }) {
  const total = desk.ratings.buy + desk.ratings.outperform + desk.ratings.hold + desk.ratings.sell;
  const parts = [
    { label: "買進", n: desk.ratings.buy, tone: "bg-up" },
    { label: "優於", n: desk.ratings.outperform, tone: "bg-amber" },
    { label: "持有", n: desk.ratings.hold, tone: "bg-mute-2" },
    { label: "賣出", n: desk.ratings.sell, tone: "bg-down" },
  ];
  return (
    <div className="via-stack">
      <div className="via-pair">
        <Target name="FactSet" px={desk.factset} low={desk.fsLow} high={desk.fsHigh} n={desk.fsN} spot={desk.px} />
        <Target name="YFinance" px={desk.yfinance} low={desk.yfLow} high={desk.yfHigh} n={desk.yfN} spot={desk.px} />
      </div>
      <section className="border border-line p-[10px]">
        <h3 className="font-display text-base font-extrabold">分析師評級</h3>
        <p className="font-mono text-eb text-mute">n={total} · 桌面分布，不是投顧原文</p>
        <div className="mt-2 flex h-3 overflow-hidden">
          {parts.map((part) => (
            <span key={part.label} className={part.tone} style={{ width: `${(part.n / total) * 100}%` }} />
          ))}
        </div>
        <p className="mt-2 font-mono text-xs text-mute">{parts.map((part) => `${part.label} ${part.n}`).join(" · ")}</p>
      </section>
      <section className="overflow-x-auto border border-line">
        <h3 className="border-b border-line px-[9px] py-[5px] font-display text-base font-extrabold">年度 EPS / 營收共識</h3>
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="font-mono text-eb text-mute">
            <tr className="border-b border-line text-right">
              {["年度", "最低", "中位", "最高", "營收", "分析師", "P/E"].map((label) => (
                <th key={label} className="px-[9px] py-[5px] text-left font-medium">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono">
            {desk.years.map((row) => (
              <tr key={row.year} className="border-b border-soft">
                <td className="px-[9px] py-[5px]">{row.year}</td>
                <td className="px-[9px] py-[5px]">{num(row.low)}</td>
                <td className="px-[9px] py-[5px]">{num(row.mid)}</td>
                <td className="px-[9px] py-[5px]">{num(row.high)}</td>
                <td className="px-[9px] py-[5px]">{num(row.revenue)}</td>
                <td className="px-[9px] py-[5px]">{row.analysts}</td>
                <td className="px-[9px] py-[5px]">{num(row.pe)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="via-pair">
        <Band title="Forward P/E 帶" multiple={desk.fwdPe} marks={desk.bands.pe} />
        <Band title="P/B 帶" multiple={desk.pb} marks={desk.bands.pb} />
      </section>
    </div>
  );
}

function Target({ name, px, low, high, n, spot }: { name: string; px: number; low: number; high: number; n: number; spot: number }) {
  const up = px >= spot;
  return (
    <section className="via-sub via-target border border-line p-[10px]">
      <p className="font-mono text-eb tracking-widest text-mute">{name}</p>
      <p className={`font-mono text-2xl ${up ? "text-up" : "text-down"}`}>{num(px)}</p>
      <p className="font-mono text-sm text-ink-2">{signed(((px - spot) / spot) * 100, 1)}% · n={n}</p>
      <p className="font-mono text-eb text-mute">低 {num(low)} · 高 {num(high)}</p>
      <div className="relative h-2 bg-soft">
        <span
          className="absolute top-0 h-2 w-1.5 bg-ink"
          style={{ left: `${Math.max(0, Math.min(100, ((spot - low) / (high - low || 1)) * 100))}%` }}
        />
      </div>
    </section>
  );
}

function Band({ title, multiple, marks }: { title: string; multiple: number; marks: number[] }) {
  const labels = ["Q10", "Q25", "Q50", "Q75", "Q90"];
  return (
    <section className="via-sub via-band border border-line p-[10px]">
      <h3 className="font-display text-base font-extrabold">{title}</h3>
      <p className="font-mono text-sm">{num(multiple)}×</p>
      <div className="grid grid-cols-5 gap-1 font-mono text-eb text-mute">
        {marks.map((mark, index) => (
          <div key={labels[index]}>
            <div className="mb-1 h-8 bg-soft">
              <div className="h-full bg-blue/70" style={{ width: `${30 + index * 14}%` }} />
            </div>
            <p>{labels[index]}</p>
            <p className="text-ink">{int(mark)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Chips({ desk }: { desk: Desk }) {
  return (
    <div className="via-stack">
      <section className="overflow-x-auto border border-line">
        <h3 className="border-b border-line px-[9px] py-[5px] font-display text-base font-extrabold">籌碼總覽</h3>
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="font-mono text-eb text-mute">
            <tr className="border-b border-line">
              {["分類", "當日", "5 日", "20 日", "60 日", "單位"].map((label) => (
                <th key={label} className="px-[9px] py-[5px] text-left font-medium">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono">
            {desk.chips.map((row) => (
              <tr key={row.id} className="border-b border-soft">
                <td className="px-[9px] py-[5px]">{row.label}</td>
                {[row.d1, row.d5, row.d20, row.d60].map((value, index) => (
                  <td key={index} className={`px-[9px] py-[5px] ${row.id === "day" ? "text-ink" : value >= 0 ? "text-up" : "text-down"}`}>
                    {row.id === "day" ? int(value) : signed(value)}
                  </td>
                ))}
                <td className="px-[9px] py-[5px] text-mute">{row.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="grid gap-px bg-line sm:grid-cols-3">
        <Stat label="融資餘額 張" value={int(desk.margin)} />
        <Stat label="融券餘額 張" value={int(desk.shortBal)} />
        <Stat label="券資比" value={`${num(desk.shortRatio)}%`} />
      </section>
    </div>
  );
}

function Audit({ desk, period }: { desk: Desk; period: string }) {
  const rows = [
    { src: "序列收盤", lamp: "一致", note: "技術面報價取自同一條調整後收盤，不另造價。" },
    { src: "FactSet × YFinance", lamp: desk.match === "MATCH" ? "一致" : "落差", note: `目標價差 ${num(desk.gapPct, 2)}%。小於 2% 視為欄位一致。` },
    { src: "損益與比率", lamp: "推導", note: "由季序列與共識 EPS 展開。不是 MOPS 原文。" },
  ];
  return (
    <div className="via-stack">
      <section className="border border-line">
        {rows.map((row) => (
          <div key={row.src} className="grid gap-1 border-b border-soft px-[9px] py-[7px] sm:grid-cols-[9rem_4rem_1fr]">
            <p className="text-sm">{row.src}</p>
            <p className={`font-mono text-sm ${row.lamp === "落差" ? "text-amber" : row.lamp === "推導" ? "text-mute" : "text-teal"}`}>{row.lamp}</p>
            <p className="text-sm text-ink-2">{row.note}</p>
          </div>
        ))}
      </section>
      <section className="border border-line p-[10px] text-sm text-ink-2">
        <p>這張工作台的指紋吃收盤、兩個目標價、評級人數、籌碼合計，以及期間 {period}。切換五個分頁不會升版。</p>
        <p className="mt-2">視覺鎖只固定顏色。這裡的數字不進色盤，色盤也不改這裡的報價。</p>
      </section>
    </div>
  );
}
