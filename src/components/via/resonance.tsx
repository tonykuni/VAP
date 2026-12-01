import { useMemo, useState } from "react";
import { lockAxis } from "@/lib/via/axis";
import { pearsonPairs, spearmanPairs, windowPairs } from "@/lib/via/correlate";
import { bandsFor, type EventBand } from "@/lib/via/events";
import { TW_PANELS } from "@/lib/via/registry";
import { cumulate, peersFor, seriesFor, SYMBOLS, PERIODS, type Period, type StockPack, type Nums } from "@/lib/via/stock";
import { formatFigure, type StockPrefs } from "@/lib/via/engine";

const UP = "#c96b5a";
const DN = "#5a9e6f";

type Trace = { values: Nums; color: string; width?: number; fill?: boolean; dash?: boolean };

export function Resonance({ stock, onStock }: { stock: StockPrefs; onStock: (patch: Partial<StockPrefs>) => void }) {
  const pack = useMemo(() => seriesFor(stock.symbol, stock.period), [stock.symbol, stock.period]);
  const order = stock.order.length ? stock.order : TW_PANELS.map((panel) => panel.id);
  const flow = stock.inst === "cum"
    ? { foreign: cumulate(pack.foreign), trust: cumulate(pack.trust), dealer: cumulate(pack.dealer) }
    : pack;

  function move(id: string, dir: -1 | 1) {
    const next = [...order];
    const index = next.indexOf(id);
    const swap = index + dir;
    if (index < 0 || swap < 0 || swap >= next.length) return;
    const a = TW_PANELS.find((panel) => panel.id === next[index]);
    const b = TW_PANELS.find((panel) => panel.id === next[swap]);
    if (a?.fixed || b?.fixed) return;
    [next[index], next[swap]] = [next[swap], next[index]];
    onStock({ order: next });
  }

  function toggle(id: string) {
    const panel = TW_PANELS.find((item) => item.id === id);
    if (!panel || panel.fixed) return;
    const hidden = stock.hidden.includes(id) ? stock.hidden.filter((item) => item !== id) : [...stock.hidden, id];
    onStock({ hidden });
  }

  return (
    <div className="border-t border-line">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <label className="font-mono text-eb text-mute">
          代號
          <input
            defaultValue={stock.symbol}
            key={stock.symbol}
            aria-label="股票代號"
            className="ml-2 h-11 w-24 border border-line bg-paper px-2 font-mono text-ink"
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              const value = event.currentTarget.value.trim().toUpperCase().replace(/\.TW$/, "");
              if (value) onStock({ symbol: value });
            }}
          />
        </label>
        <div className="flex flex-wrap gap-1">
          {SYMBOLS.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => onStock({ symbol: item.code })}
              className={`h-11 border px-2 font-mono text-xs ${stock.symbol === item.code ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink"}`}
            >
              {item.name} {item.code}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-1">
          {PERIODS.map((period) => (
            <button
              key={period}
              type="button"
              onClick={() => onStock({ period })}
              className={`h-11 border px-2 font-mono text-xs ${stock.period === period ? "border-up bg-up text-paper" : "border-line"}`}
            >
              {period}
            </button>
          ))}
        </div>
      </div>

      <div className="via-scards">
        <Quote label="收盤" value={formatFigure(pack.last.toFixed(2))} tone={pack.chg >= 0 ? UP : DN} series={pack.c.slice(-20)} up={pack.chg >= 0} />
        <Quote label="漲跌" value={formatFigure(`${pack.chg >= 0 ? "+" : ""}${pack.chg.toFixed(2)}`)} tone={pack.chg >= 0 ? UP : DN} />
        <Quote label="幅度" value={formatFigure(`${pack.chgPct >= 0 ? "+" : ""}${pack.chgPct.toFixed(2)}%`)} tone={pack.chg >= 0 ? UP : DN} />
        <Quote label="成交量" value={formatFigure(String(Math.round(pack.v[pack.v.length - 1] ?? 0)))} tone="#1e1d1a" />
      </div>
      <p className="px-3 py-1 font-mono text-eb text-mute">紅漲綠跌 · 調整後價格 · 假日不留空列 · 量不前值遞補 · 色序不跟 Seaborn 切換</p>

      <div className="flex flex-wrap gap-1 px-3 pb-2">
        {order.map((id) => {
          const panel = TW_PANELS.find((item) => item.id === id);
          if (!panel) return null;
          const off = stock.hidden.includes(id);
          return (
            <button
              key={id}
              type="button"
              disabled={panel.fixed}
              onClick={() => toggle(id)}
              className={`h-11 border px-2 font-mono text-xs ${panel.fixed ? "border-line bg-soft text-mute" : off ? "border-line text-mute line-through" : "border-violet text-violet"}`}
            >
              {panel.name}
            </button>
          );
        })}
        <span className="ml-auto inline-flex h-11 items-center gap-1 font-mono text-xs">
          三大法人
          <button type="button" className={`h-11 border px-2 ${stock.inst === "single" ? "border-ink bg-ink text-paper" : "border-line"}`} onClick={() => onStock({ inst: "single" })}>單日</button>
          <button type="button" className={`h-11 border px-2 ${stock.inst === "cum" ? "border-ink bg-ink text-paper" : "border-line"}`} onClick={() => onStock({ inst: "cum" })}>累積</button>
        </span>
      </div>

      {order.filter((id) => !stock.hidden.includes(id)).map((id) => (
        <PanelChart key={id} id={id} pack={pack} flow={flow} flowLevel={stock.inst === "cum"} onMove={move} />
      ))}

      <section className="border-t border-line px-3 py-2">
        <h3 className="font-display text-sm font-extrabold">基本面</h3>
        <div className="mt-2 grid gap-2 lg:grid-cols-3">
          <Mini title="營收" labels={pack.fund.q} bars={pack.fund.rev} />
          <Mini title="毛利率 · 營益率 · 淨利率" labels={pack.fund.q} lines={[
            { values: pack.fund.gm, color: "#c4943a" },
            { values: pack.fund.om, color: "#c96b5a" },
            { values: pack.fund.nm, color: "#439a9a" },
          ]} />
          <Mini title="每股盈餘" labels={pack.fund.q} bars={pack.fund.eps} />
        </div>
      </section>

      <section className="border-t border-line px-3 py-2">
        <h3 className="font-display text-sm font-extrabold">同業</h3>
        <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {peersFor(pack.code).map((peer) => (
            <li key={peer.code}>
              <PeerCard code={peer.code} name={peer.name} onPick={() => onStock({ symbol: peer.code })} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Quote({ label, value, tone, series, up }: { label: string; value: string; tone: string; series?: number[]; up?: boolean }) {
  return (
    <div className="via-sc">
      {series && series.length > 1 && up != null && <CloseWash values={series} up={up} />}
      <p className="l">{label}</p>
      <p className="v" style={{ color: tone }}>{value}</p>
      <p className="h font-mono text-[10px]">{series ? "20D 調整收盤" : ""}</p>
    </div>
  );
}

function CloseWash({ values, up }: { values: number[]; up: boolean }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 160;
  const height = 72;
  const line = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const y = height - ((value - min) / span) * (height - 6) - 3;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join("");
  const color = up ? "#c96b5a" : "#5a9e6f";
  return (
    <svg className="via-wash" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={`${line} L${width},${height} L0,${height} Z`} fill={color} fillOpacity={0.4} />
      <path d={line} fill="none" stroke={color} strokeOpacity={0.8} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function PanelChart({ id, pack, flow, flowLevel, onMove }: { id: string; pack: StockPack; flow: { foreign: number[]; trust: number[]; dealer: number[] }; flowLevel: boolean; onMove: (id: string, dir: -1 | 1) => void }) {
  const meta = TW_PANELS.find((panel) => panel.id === id);
  const body = draw(id, pack, flow, flowLevel);
  if (!meta || !body) return null;
  return (
    <section className="border-t border-line">
      <header className="flex items-center gap-2 px-3 py-1">
        <h3 className="font-display text-sm font-extrabold">{meta.name}</h3>
        <span className="font-mono text-eb text-mute">{meta.en}</span>
        {!meta.fixed && (
          <span className="ml-auto flex gap-1">
            <button type="button" className="h-11 border border-line px-2 font-mono text-xs" onClick={() => onMove(id, -1)} aria-label={`${meta.name} 上移`}>上</button>
            <button type="button" className="h-11 border border-line px-2 font-mono text-xs" onClick={() => onMove(id, 1)} aria-label={`${meta.name} 下移`}>下</button>
          </span>
        )}
      </header>
      <div className="px-2 pb-2" style={{ height: id === "price_main" || id === "inst_flow" ? undefined : 96 }}>{body}</div>
    </section>
  );
}

function draw(id: string, pack: StockPack, flow: { foreign: number[]; trust: number[]; dealer: number[] }, flowLevel: boolean) {
  if (id === "price_main") return <PriceChart pack={pack} height={200} />;
  if (id === "volume") {
    return (
      <Plot
        bars={{
          values: pack.v,
          color: (_, index) => (pack.c[index] >= pack.o[index] ? UP : DN),
        }}
        traces={[{ values: pack.volMa, color: "#4c78a8", width: 1 }]}
      />
    );
  }
  if (id === "macd") {
    return (
      <Plot
        bars={{ values: pack.hist, color: (value) => (value >= 0 ? UP : DN) }}
        traces={[
          { values: pack.macd, color: "#4c78a8", width: 1 },
          { values: pack.signal, color: "#c4943a", width: 1 },
        ]}
      />
    );
  }
  if (id === "rsi_kd") {
    return (
      <Plot
        guides={[30, 70]}
        traces={[{ values: pack.rsi, color: "#c96b5a", width: 1 }]}
        right={[
          { values: pack.k, color: "#4c78a8", width: 1 },
          { values: pack.d, color: "#c4943a", width: 1, dash: true },
        ]}
      />
    );
  }
  if (id === "obv") return <Plot traces={[{ values: pack.obv, color: "#4c78a8", width: 1, fill: true }]} />;
  if (id === "atr_natr") {
    return (
      <Plot
        traces={[{ values: pack.atr, color: "#7a6daa", width: 1 }]}
        right={[{ values: pack.natr, color: "#439a9a", width: 1 }]}
      />
    );
  }
  if (id === "inst_flow") {
    return <FlowBoard pack={pack} flow={flow} flowLevel={flowLevel} />;
  }
  if (id === "inst_holding") {
    return (
      <Plot
        traces={[{ values: pack.holdF, color: "#4c78a8", width: 1 }]}
        right={[
          { values: pack.holdT, color: "#c96b5a", width: 1 },
          { values: pack.holdD, color: "#7a6daa", width: 1 },
        ]}
      />
    );
  }
  if (id === "margin_credit") {
    return (
      <Plot
        traces={[{ values: pack.margin, color: "#c4943a", width: 1 }]}
        right={[{ values: pack.ratio, color: "#c96b5a", width: 1, dash: true }]}
      />
    );
  }
  if (id === "futures_position") {
    return (
      <Plot
        traces={[{ values: pack.c, color: "#1e1d1a", width: 1 }]}
        right={[{ values: pack.futNet, color: "#4c78a8", width: 1 }]}
      />
    );
  }
  if (id === "day_trading") {
    return (
      <Plot
        traces={[{ values: pack.dayRatio, color: "#439a9a", width: 1 }]}
        right={[{ values: pack.dayValue, color: "#c4943a", width: 1 }]}
      />
    );
  }
  if (id === "normalized_price") {
    return (
      <Plot
        guides={[100]}
        traces={[
          { values: pack.norm, color: UP, width: 1.2 },
          { values: pack.bench, color: "#4c78a8", width: 1, dash: true },
        ]}
      />
    );
  }
  if (id === "risk_hv_dd") {
    return (
      <Plot
        traces={[
          { values: pack.hv20, color: "#c4943a", width: 1 },
          { values: pack.hv60, color: "#7a6daa", width: 1 },
        ]}
        right={[{ values: pack.dd, color: DN, width: 1, fill: true }]}
      />
    );
  }
  if (id === "risk_beta_corr") {
    return (
      <Plot
        traces={[{ values: pack.beta, color: "#4c78a8", width: 1 }]}
        right={[{ values: pack.corr, color: "#c96b5a", width: 1 }]}
      />
    );
  }
  return null;
}

const SPANS = [5, 10, 20, 60, 120, 240] as const;
const SPAN_COLOR: Record<(typeof SPANS)[number], string> = {
  5: "#c4943a",
  10: "#4c78a8",
  20: "#5a9e6f",
  60: "#7a6daa",
  120: "#c96b5a",
  240: "#6b6860",
};

function diff(values: number[]): number[] {
  return values.map((value, index) => (index === 0 ? Number.NaN : value - values[index - 1]));
}

function fmt(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
}

const QUIET: [number, number][] = [[0, 0], [0, 2], [2, 0], [2, 2], [1, 0], [1, 2], [0, 1], [2, 1], [1, 1]];

function quietCell(counts: number[][]): [number, number] {
  let best = QUIET[0];
  let score = Infinity;
  for (const cell of QUIET) {
    const value = counts[cell[0]][cell[1]];
    if (value < score) {
      score = value;
      best = cell;
    }
  }
  return best;
}

function chip(active: boolean): string {
  return `h-8 border px-1.5 font-mono text-[10px] leading-none ${active ? "border-ink bg-ink text-paper" : "border-line bg-paper/70 text-mute"}`;
}

export function PriceChart({ pack, height = 220 }: { pack: StockPack; height?: number }) {
  const [on, setOn] = useState<Record<string, boolean>>({ ma5: true, ma20: true, ma60: true, ema20: true });
  const traces = SPANS.flatMap((span) => {
    const rows: Trace[] = [];
    if (on[`ma${span}`]) rows.push({ values: pack[`ma${span}`], color: SPAN_COLOR[span], width: 1.1 });
    if (on[`ema${span}`]) rows.push({ values: pack[`ema${span}`], color: SPAN_COLOR[span], width: 1.1, dash: true });
    return rows;
  });
  return (
    <div>
      <div className="via-chrome flex flex-wrap gap-1 py-1">
        {SPANS.map((span) => (
          <button key={`ma${span}`} type="button" onClick={() => setOn((prev) => ({ ...prev, [`ma${span}`]: !prev[`ma${span}`] }))} className={chip(Boolean(on[`ma${span}`]))}>
            MA{span}
          </button>
        ))}
      </div>
      <div className="via-chrome flex flex-wrap gap-1 pb-1">
        {SPANS.map((span) => (
          <button key={`ema${span}`} type="button" onClick={() => setOn((prev) => ({ ...prev, [`ema${span}`]: !prev[`ema${span}`] }))} className={chip(Boolean(on[`ema${span}`]))}>
            EMA{span}
          </button>
        ))}
      </div>
      <div style={{ height }}>
        <Plot
          height={height}
          dates={pack.dates}
          candles={{ o: pack.o, h: pack.h, l: pack.l, c: pack.c }}
          traces={traces}
          bands={bandsFor(pack.dates, pack.code)}
          note={`MA ${SPANS.filter((span) => on[`ma${span}`]).join(" ") || "—"}\nEMA ${SPANS.filter((span) => on[`ema${span}`]).join(" ") || "—"}`}
        />
      </div>
      <p className="via-chrome font-mono text-eb text-mute">調整後價格。K 線紅漲綠跌。MA 實線，EMA 虛線。EMA 以第一個窗口的簡單平均為種子，未滿期數不畫。</p>
    </div>
  );
}

export function FlowBoard({
  pack,
  flow,
  flowLevel = false,
}: {
  pack: StockPack;
  flow: { foreign: number[]; trust: number[]; dealer: number[] };
  flowLevel?: boolean;
}) {
  const [left, setLeft] = useState<"stack" | "day" | "cum">("stack");
  const [rightMode, setRight] = useState<"level" | "chg">("level");
  const [window, setWindow] = useState<"off" | "20" | "60" | "all">("60");
  const [method, setMethod] = useState<"pearson" | "spearman">("spearman");
  const rightValues = rightMode === "level" ? pack.fx : pack.fxChg;
  const leftLabel = left === "stack" ? "三大法人" : left === "day" ? "外資日" : "外資累積";
  const rightLabel = rightMode === "level" ? "新台幣匯率" : "匯率日變動";
  const leftChange = left === "day"
    ? pack.foreign
    : left === "cum"
      ? diff(pack.foreignCum)
      : flowLevel
        ? diff(flow.foreign.map((value, index) => value + flow.trust[index] + flow.dealer[index]))
        : flow.foreign.map((value, index) => value + flow.trust[index] + flow.dealer[index]);
  const rightChange = rightMode === "chg" ? pack.fxChg : diff(pack.fx);
  const pairs = window === "off" ? [] : windowPairs(leftChange, rightChange, window === "all" ? "all" : Number(window));
  const linear = pairs.length ? pearsonPairs(pairs) : null;
  const ranked = pairs.length ? spearmanPairs(pairs) : null;
  const score = method === "spearman" ? ranked : linear;
  const leftMath = left === "day" || (left === "stack" && !flowLevel) ? "日差額，不差分" : "先一階差分";
  const rightMath = rightMode === "chg" ? "日變動，不差分" : "價位先一階差分";

  return (
    <div>
      <div className="via-chrome flex flex-wrap items-center gap-1 py-1">
        <span className="font-mono text-eb text-mute">左軸</span>
        {(
          [
            ["stack", "法人堆疊"],
            ["day", "外資日"],
            ["cum", "外資累積"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setLeft(id)} className={chip(left === id)}>
            {label}
          </button>
        ))}
        <span className="ml-2 font-mono text-eb text-mute">右軸</span>
        {(
          [
            ["level", "匯率"],
            ["chg", "日變動"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setRight(id)} className={chip(rightMode === id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="via-chrome flex flex-wrap items-center gap-1 pb-1">
        <span className="font-mono text-eb text-mute">關聯</span>
        {(
          [
            ["pearson", "Pearson"],
            ["spearman", "Spearman"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setMethod(id)} className={chip(method === id)}>
            {label}
          </button>
        ))}
        {(
          [
            ["off", "關"],
            ["20", "20 日"],
            ["60", "60 日"],
            ["all", "全期"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setWindow(id)} className={chip(window === id)}>
            {label}
          </button>
        ))}
        <span className="font-mono text-sm text-ink">
          {window === "off" || !score
            ? "未計算"
            : `${method === "spearman" ? "ρ" : "r"} = ${fmt(score.r)} · n=${score.n}${linear && ranked ? ` · ${method === "spearman" ? "r" : "ρ"} ${fmt(method === "spearman" ? linear.r : ranked.r)}` : ""}`}
        </span>
      </div>
      <div className="h-40">
        {left === "stack" ? (
          <Plot
            height={160}
            dates={pack.dates}
            bands={bandsFor(pack.dates, pack.code)}
            note={`${leftLabel} · ${rightLabel}\n${method === "spearman" ? "ρ" : "r"} ${window === "off" ? "關" : window === "all" ? "全期" : `${window}D`} ${score ? fmt(score.r) : "—"}`}
            stacks={[
              { values: flow.foreign, color: "var(--color-blue)" },
              { values: flow.trust, color: "var(--color-amber)" },
              { values: flow.dealer, color: "var(--color-violet)" },
            ]}
            right={[{ values: rightValues, color: "var(--color-teal)", width: 1.3, dash: rightMode === "chg" }]}
          />
        ) : (
          <Plot
            height={160}
            dates={pack.dates}
            guides={left === "cum" ? [0] : []}
            bands={bandsFor(pack.dates, pack.code)}
            note={`${leftLabel} · ${rightLabel}\n${method === "spearman" ? "ρ" : "r"} ${window === "off" ? "關" : window === "all" ? "全期" : `${window}D`} ${score ? fmt(score.r) : "—"}`}
            bars={left === "day" ? { values: pack.foreign, color: (value) => (value >= 0 ? UP : DN) } : undefined}
            traces={left === "cum" ? [{ values: pack.foreignCum, color: "var(--color-blue)", width: 1.4 }] : []}
            right={[{ values: rightValues, color: "var(--color-teal)", width: 1.3, dash: rightMode === "chg" }]}
          />
        )}
      </div>
      <p className="via-chrome font-mono text-eb text-mute">
        {leftLabel} · 左 · {rightLabel} · 右。
        {method === "spearman"
          ? " Spearman：先換平均名次，再算 Pearson。無平手才可用 ρ = 1 − 6Σd² / (n(n²−1))。"
          : " Pearson r = Σ(x−x̄)(y−ȳ) / √[Σ(x−x̄)² Σ(y−ȳ)²]。"}
        左：{leftMath}。右：{rightMath}。法人堆疊先加總。
        {linear && ranked && Math.abs(linear.r - ranked.r) >= 0.15 ? " 兩者差開，是離群日的幅度，不是方向。" : ""}
      </p>
      <p className="via-chrome mt-1 flex flex-wrap gap-3 font-mono text-eb text-mute">
        <span className="text-blue">外資</span>
        <span className="text-amber">投信</span>
        <span className="text-violet">自營</span>
        <span className="text-teal">{rightLabel}</span>
      </p>
    </div>
  );
}

type StackSeries = { values: number[]; color: string };

function Plot({
  traces = [],
  right = [],
  bars,
  stacks,
  candles,
  guides = [],
  dates,
  bands = [],
  note,
  height = candles ? 188 : 96,
}: {
  traces?: Trace[];
  right?: Trace[];
  bars?: { values: number[]; color: (value: number, index: number) => string };
  stacks?: StackSeries[];
  candles?: { o: number[]; h: number[]; l: number[]; c: number[] };
  guides?: number[];
  dates?: string[];
  bands?: EventBand[];
  note?: string;
  height?: number;
}) {
  const width = 720;
  const pad = { l: 44, r: right.length ? 44 : 8, t: 6, b: dates ? 16 : 6 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const n = candles?.c.length ?? bars?.values.length ?? stacks?.[0]?.values.length ?? traces[0]?.values.length ?? right[0]?.values.length ?? 1;
  const leftValues = [
    ...traces.flatMap((trace) => trace.values),
    ...(bars?.values ?? []),
    ...(stacks?.flatMap((series) => series.values) ?? []),
    ...(candles ? [...candles.h, ...candles.l] : []),
    ...guides,
  ].filter((value): value is number => value != null && Number.isFinite(value));
  const rightValues = right.flatMap((trace) => trace.values).filter((value): value is number => value != null && Number.isFinite(value));
  const signed = leftValues.some((value) => value < 0) || Boolean(bars?.values.some((value) => value < 0)) || Boolean(stacks?.some((series) => series.values.some((value) => value < 0)));
  const leftAxis = lockAxis(leftValues.length ? leftValues : [0, 1], signed || Boolean(bars) || Boolean(stacks));
  const rightAxis = lockAxis(rightValues.length ? rightValues : [0, 1], rightValues.some((value) => value < 0));
  const yL = scale(leftAxis.range, pad.t, plotH);
  const yR = scale(rightAxis.range, pad.t, plotH);
  const x = (index: number) => pad.l + (n <= 1 ? plotW / 2 : (index / (n - 1)) * plotW);
  const slot = plotW / Math.max(n, 1);
  const ink = [0, 0, 0].map(() => [0, 0, 0]);
  const mark = (px: number, py: number) => {
    if (px < pad.l || px > pad.l + plotW || py < pad.t || py > pad.t + plotH) return;
    const col = Math.min(2, Math.floor(((px - pad.l) / Math.max(plotW, 1)) * 3));
    const row = Math.min(2, Math.floor(((py - pad.t) / Math.max(plotH, 1)) * 3));
    ink[row][col] += 1;
  };
  const markSpan = (px: number, y0: number, y1: number) => {
    const top = Math.min(y0, y1);
    const bot = Math.max(y0, y1);
    for (let step = 0; step <= 4; step += 1) mark(px, top + ((bot - top) * step) / 4);
  };
  traces.forEach((trace) => trace.values.forEach((value, index) => {
    if (value != null && Number.isFinite(value)) mark(x(index), yL(value));
  }));
  right.forEach((trace) => trace.values.forEach((value, index) => {
    if (value != null && Number.isFinite(value)) mark(x(index), yR(value));
  }));
  candles?.c.forEach((_, index) => markSpan(x(index), yL(candles.h[index]), yL(candles.l[index])));
  bars?.values.forEach((value, index) => markSpan(x(index), yL(0), yL(value)));
  if (stacks?.[0]) {
    stacks[0].values.forEach((_, index) => {
      let up = 0;
      let down = 0;
      stacks.forEach((series) => {
        const value = series.values[index] ?? 0;
        if (value > 0) up += value;
        else down += value;
      });
      markSpan(x(index), yL(0), yL(up));
      markSpan(x(index), yL(0), yL(down));
    });
  }
  bands.forEach((band) => {
    const leftCol = Math.min(2, Math.max(0, Math.floor(((x(band.from) - pad.l) / Math.max(plotW, 1)) * 3)));
    const rightCol = Math.min(2, Math.max(0, Math.floor(((x(band.to) - pad.l) / Math.max(plotW, 1)) * 3)));
    for (let col = leftCol; col <= rightCol; col += 1) {
      ink[0][col] += 6;
      ink[1][col] += 6;
      ink[2][col] += 6;
    }
  });
  const [noteRow, noteCol] = quietCell(ink);
  const cellW = plotW / 3;
  const cellH = plotH / 3;
  const noteLines = (note ?? "").split("\n").slice(0, 2);
  const noteRight = noteCol === 2;
  const noteX = noteRight ? pad.l + (noteCol + 1) * cellW - 3 : pad.l + noteCol * cellW + 3;
  const noteY = pad.t + noteRow * cellH + 10;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full" role="img">
      {leftAxis.ticks.map((tick) => (
        <g key={`l${tick}`}>
          <line x1={pad.l} x2={width - pad.r} y1={yL(tick)} y2={yL(tick)} stroke="#ecebe6" />
          <text x={pad.l - 3} y={yL(tick) + 3} textAnchor="end" fill="#6b6860" fontSize="9" fontFamily="DM Mono, monospace">
            {compact(tick)}
          </text>
        </g>
      ))}
      {right.length > 0 && rightAxis.ticks.map((tick) => (
        <text key={`r${tick}`} x={width - pad.r + 3} y={yR(tick) + 3} fill="#439a9a" fontSize="9" fontFamily="DM Mono, monospace">
          {compact(tick)}
        </text>
      ))}
      {bands.map((band) => {
        const x0 = x(band.from) - slot * 0.5;
        const x1 = x(band.to) + slot * 0.5;
        return (
          <g key={`${band.name}-${band.from}`}>
            <rect x={Math.min(x0, x1)} y={pad.t} width={Math.max(1, Math.abs(x1 - x0))} height={plotH} fill={band.color} fillOpacity="0.25" />
            <line x1={x(band.from)} x2={x(band.from)} y1={pad.t} y2={pad.t + plotH} stroke={band.color} strokeWidth="0.8" />
            <line x1={x(band.to)} x2={x(band.to)} y1={pad.t} y2={pad.t + plotH} stroke={band.color} strokeWidth="0.8" strokeDasharray="2 2" />
            <text x={x(band.from) + 2} y={pad.t + 9} fill={band.color} fontSize="8" fontFamily="DM Mono, monospace">{band.name}</text>
          </g>
        );
      })}
      {stacks && stacks[0].values.map((_, index) => {
        let up = 0;
        let down = 0;
        const gap = Math.min(1.6, slot * 0.18);
        const widthBar = Math.max(0.8, slot - gap);
        return (
          <g key={index}>
            {stacks.map((series) => {
              const value = series.values[index] ?? 0;
              if (!value) return null;
              const base = value > 0 ? up : down;
              const next = base + value;
              if (value > 0) up = next;
              else down = next;
              const y0 = yL(base);
              const y1 = yL(next);
              return (
                <rect
                  key={series.color}
                  x={x(index) - widthBar / 2}
                  y={Math.min(y0, y1)}
                  width={widthBar}
                  height={Math.max(1, Math.abs(y1 - y0))}
                  fill={series.color}
                  fillOpacity={value > 0 ? 0.9 : 0.5}
                />
              );
            })}
          </g>
        );
      })}
      {bars && bars.values.map((value, index) => {
        const zero = yL(0);
        const y = yL(value);
        const top = Math.min(zero, y);
        return <rect key={index} x={x(index) - slot * 0.32} y={top} width={Math.max(1, slot * 0.64)} height={Math.max(1, Math.abs(y - zero))} fill={bars.color(value, index)} fillOpacity="0.8" />;
      })}
      {candles && candles.c.map((close, index) => {
        const up = close >= candles.o[index];
        const color = up ? UP : DN;
        const bodyTop = yL(Math.max(close, candles.o[index]));
        const bodyBot = yL(Math.min(close, candles.o[index]));
        return (
          <g key={index}>
            <line x1={x(index)} x2={x(index)} y1={yL(candles.h[index])} y2={yL(candles.l[index])} stroke={color} />
            <rect x={x(index) - slot * 0.28} y={bodyTop} width={Math.max(1, slot * 0.56)} height={Math.max(1, bodyBot - bodyTop)} fill={color} fillOpacity="0.85" />
          </g>
        );
      })}
      {traces.map((trace) => (
        <Path key={trace.color + (trace.dash ? "d" : "")} trace={trace} x={x} y={yL} plotBottom={pad.t + plotH} />
      ))}
      {right.map((trace) => (
        <Path key={`r${trace.color}`} trace={trace} x={x} y={yR} plotBottom={pad.t + plotH} />
      ))}
      {dates && (
        <g>
          <text x={pad.l} y={height - 3} fill="#6b6860" fontSize="9" fontFamily="DM Mono, monospace">{dates[0]}</text>
          <text x={width - pad.r} y={height - 3} textAnchor="end" fill="#6b6860" fontSize="9" fontFamily="DM Mono, monospace">{dates[dates.length - 1]}</text>
        </g>
      )}
      {note && (
        <g className="via-note" opacity="0.72">
          <rect
            x={noteRight ? noteX - Math.min(cellW - 6, Math.max(...noteLines.map((line) => line.length)) * 4.7) : noteX - 2}
            y={noteY - 8}
            width={Math.min(cellW - 4, Math.max(...noteLines.map((line) => line.length)) * 4.7 + 6)}
            height={noteLines.length * 10 + 4}
            fill="#f5f4f0"
            fillOpacity="0.92"
          />
          {noteLines.map((line, index) => (
            <text key={line} x={noteX} y={noteY + index * 10} textAnchor={noteRight ? "end" : "start"} fill="#1e1d1a" fontSize="8" fontFamily="DM Mono, monospace">
              {line}
            </text>
          ))}
        </g>
      )}
    </svg>
  );
}

function Path({ trace, x, y, plotBottom }: { trace: Trace; x: (i: number) => number; y: (v: number) => number; plotBottom: number }) {
  let d = "";
  let pen = false;
  const pts: { x: number; y: number }[] = [];
  trace.values.forEach((value, index) => {
    if (value == null || !Number.isFinite(value)) {
      pen = false;
      return;
    }
    const px = x(index);
    const py = y(value);
    pts.push({ x: px, y: py });
    d += `${pen ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`;
    pen = true;
  });
  if (!d) return null;
  const fillD = trace.fill && pts.length
    ? `${d}L${pts[pts.length - 1].x.toFixed(1)},${plotBottom} L${pts[0].x.toFixed(1)},${plotBottom} Z`
    : "";
  return (
    <g>
      {fillD && <path d={fillD} fill={trace.color} fillOpacity="0.16" />}
      <path d={d} fill="none" stroke={trace.color} strokeWidth={trace.width ?? 1} strokeDasharray={trace.dash ? "3 2" : undefined} />
    </g>
  );
}

function Mini({
  title,
  labels,
  bars,
  line,
  lines,
}: {
  title: string;
  labels: string[];
  bars?: number[];
  line?: number[];
  lines?: { values: number[]; color: string }[];
}) {
  const values = [...(bars ?? []), ...(line ?? []), ...(lines?.flatMap((item) => item.values) ?? [])];
  const axis = lockAxis(values, false);
  const y = scale(axis.range, 8, 70);
  const x = (index: number) => 28 + (index / Math.max(labels.length - 1, 1)) * 200;
  return (
    <figure className="border border-line bg-paper">
      <figcaption className="px-2 pt-1 font-mono text-eb text-mute">{title}</figcaption>
      <svg viewBox="0 0 240 96" className="h-24 w-full" role="img" aria-label={title}>
        {bars?.map((value, index) => (
          <rect key={index} x={x(index) - 8} y={y(value)} width="16" height={Math.max(1, y(axis.range[0]) - y(value))} fill="#c4943a" fillOpacity="0.85" />
        ))}
        {line && <polyline fill="none" stroke="#c96b5a" strokeWidth="1" points={line.map((value, index) => `${x(index)},${y(value)}`).join(" ")} />}
        {lines?.map((item) => (
          <polyline key={item.color} fill="none" stroke={item.color} strokeWidth="1" points={item.values.map((value, index) => `${x(index)},${y(value)}`).join(" ")} />
        ))}
      </svg>
    </figure>
  );
}

function PeerCard({ code, name, onPick }: { code: string; name: string; onPick: () => void }) {
  const pack = useMemo(() => seriesFor(code, "60D" as Period), [code]);
  const up = pack.chg >= 0;
  const axis = lockAxis(pack.c, false);
  const y = scale(axis.range, 4, 28);
  const x = (index: number) => (index / Math.max(pack.c.length - 1, 1)) * 120;
  return (
    <button type="button" onClick={onPick} className="h-auto w-full border border-line bg-paper p-2 text-left">
      <svg viewBox="0 0 120 36" className="h-9 w-full" aria-hidden="true">
        <polyline fill="none" stroke={up ? UP : DN} strokeWidth="1.2" points={pack.c.map((value, index) => `${x(index)},${y(value)}`).join(" ")} />
      </svg>
      <span className="mt-1 flex items-baseline justify-between gap-2">
        <span className="truncate font-display text-sm font-extrabold">{name}</span>
        <span className="font-mono text-xs" style={{ color: up ? UP : DN }}>{up ? "+" : ""}{pack.chgPct.toFixed(1)}%</span>
      </span>
      <span className="font-mono text-eb text-mute">{code} · {pack.last.toFixed(2)}</span>
    </button>
  );
}

function scale(range: [number, number], top: number, plotH: number) {
  const [lo, hi] = range;
  return (value: number) => top + (1 - (value - lo) / (hi - lo || 1)) * plotH;
}

function compact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 10000) return `${(value / 1000).toFixed(0)}k`;
  if (abs >= 1000) return `${(value / 1000).toFixed(1)}k`;
  if (Number.isInteger(value) || abs >= 10) return value.toFixed(0);
  return value.toFixed(1);
}
