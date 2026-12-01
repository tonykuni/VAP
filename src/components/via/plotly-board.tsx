import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Panel, View } from "@/lib/via/engine";
import { formatTick, lockAxis, parseNum, type AxisLock } from "@/lib/via/axis";

type Combo = { id: string; name: string; colors: string[] };

const COMBOS: Combo[] = [
  {
    id: "snsDeep",
    name: "deep",
    colors: ["#4c72b0", "#dd8452", "#55a868", "#c44e52", "#8172b3", "#937860", "#da8bc3", "#8c8c8c"],
  },
  {
    id: "snsMuted",
    name: "muted",
    colors: ["#4878d0", "#ee854a", "#6acc64", "#d65f5f", "#956cb4", "#8c613c", "#dc7ec0", "#797979"],
  },
  {
    id: "snsColorblind",
    name: "colorblind",
    colors: ["#0173b2", "#de8f05", "#029e73", "#d55e00", "#cc78bc", "#ca9161", "#949494", "#56b4e9"],
  },
  {
    id: "set2",
    name: "Set2",
    colors: ["#66c2a5", "#fc8d62", "#8da0cb", "#e78ac3", "#a6d854", "#ffd92f", "#e5c494", "#b3b3b3"],
  },
  {
    id: "via",
    name: "VIA",
    colors: ["#c96b5a", "#c4943a", "#5a9e6f", "#439a9a", "#4c78a8", "#7a6daa"],
  },
  {
    id: "tab10",
    name: "tab10",
    colors: ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b", "#e377c2", "#7f7f7f"],
  },
];

type Card = {
  id: string;
  code: string;
  title: string;
  labels: string[];
  values: number[];
};

const PREFER = ["net", "weight", "z", "beta"];

function numericColumn(panel: Panel) {
  if (panel.kind !== "matrix" || !panel.rows?.length || !panel.columns) return null;
  const cols = panel.columns.filter((column) => {
    const values = panel.rows!.map((row) => parseNum(row.cells[column.key] ?? ""));
    return values.every((value) => value !== null) && values.some((value) => value !== 0);
  });
  if (!cols.length) return null;
  cols.sort((a, b) => {
    const ai = PREFER.indexOf(a.key);
    const bi = PREFER.indexOf(b.key);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
  return cols[0];
}

function labelOf(panel: Panel, skip: string): string {
  const column = panel.columns?.find((item) => item.key !== skip && item.align !== "right");
  return column?.key ?? panel.columns?.[0]?.key ?? "";
}

export function cardsFromView(view: View): Card[] {
  const cards: Card[] = [];
  const series = view.series[0];
  if (series?.points.length) {
    cards.push({
      id: series.id,
      code: "VAP-CH-03",
      title: series.name,
      labels: series.points.map((point) => point.label),
      values: series.points.map((point) => point.value),
    });
  }
  for (const panel of view.panels) {
    if (cards.length >= 4) break;
    if (panel.kind === "meters" && panel.meters?.length) {
      cards.push({
        id: panel.id,
        code: "VAP-CH-03",
        title: panel.title,
        labels: panel.meters.map((meter) => meter.label),
        values: panel.meters.map((meter) => meter.pct),
      });
      continue;
    }
    const column = numericColumn(panel);
    if (!column || !PREFER.includes(column.key) || (column.key === "contrib" && series)) continue;
    const labelKey = labelOf(panel, column.key);
    cards.push({
      id: `${panel.id}-${column.key}`,
      code: "VAP-CH-03",
      title: `${panel.title} · ${column.label}`,
      labels: panel.rows!.map((row) => row.cells[labelKey] || row.id),
      values: panel.rows!.map((row) => parseNum(row.cells[column.key] ?? "") ?? 0),
    });
  }
  if (!cards.length) {
    const points = view.kpis.flatMap((kpi) => {
      const value = parseNum(kpi.value);
      return value === null ? [] : [{ label: kpi.label, value }];
    });
    if (points.length) {
      cards.push({
        id: "kpis",
        code: "VAP-CH-03",
        title: "指標",
        labels: points.map((point) => point.label),
        values: points.map((point) => point.value),
      });
    }
  }
  return cards.slice(0, 4);
}

function useWidth(ref: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(360);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const watch = new ResizeObserver(() => setWidth(node.clientWidth));
    watch.observe(node);
    setWidth(node.clientWidth);
    return () => watch.disconnect();
  }, [ref]);
  return width;
}

type PlotlyApi = {
  react: (el: HTMLElement, data: object[], layout: object, config?: object) => Promise<unknown>;
  purge: (el: HTMLElement) => void;
  Plots: { resize: (el: HTMLElement) => void };
};

async function loadPlotly(): Promise<PlotlyApi> {
  const mod = (await import("plotly.js-basic-dist-min")) as { default?: PlotlyApi } & PlotlyApi;
  return mod.default?.react ? mod.default : mod;
}

function ChartCard({
  card,
  colors,
  landscape,
}: {
  card: Card;
  colors: string[];
  landscape: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const axis = useMemo(() => lockAxis(card.values, true), [card.values]);
  const height = landscape ? 156 : Math.min(200, 22 + card.labels.length * 22);
  const signature = `${card.id}|${landscape}|${colors.join()}|${card.values.join()}|${height}`;

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let stop = false;
    loadPlotly()
      .then((Plotly) => {
        if (stop || !host.current) return;
        return Plotly.react(host.current, [trace(card, colors, landscape)], layoutOf(card, axis, landscape), {
          displayModeBar: false,
          responsive: true,
          displaylogo: false,
        }).then(() => {
          if (stop || !host.current) return;
          Plotly.Plots.resize(host.current);
          setLive(true);
        });
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [signature, axis, card, colors, landscape]);

  return (
    <article className="min-w-0 border border-line bg-paper">
      <header className="flex items-baseline justify-between gap-2 border-b border-soft px-2 py-1">
        <h3 className="truncate font-display text-sm font-extrabold text-ink">{card.title}</h3>
        <span className="shrink-0 font-mono text-eb text-mute">{card.code}</span>
      </header>
      <div className="relative overflow-hidden bg-paper" style={{ height }}>
        <SpecSvg card={card} colors={colors} axis={axis} landscape={landscape} />
        <div ref={host} className={`absolute inset-0 ${live ? "" : "invisible"}`} />
      </div>
    </article>
  );
}

function trace(card: Card, colors: string[], landscape: boolean) {
  const marker = {
    color: card.labels.map((_, index) => colors[index % colors.length]),
    opacity: 0.88,
    line: { width: 0.8, color: card.labels.map((_, index) => colors[index % colors.length]) },
  };
  if (landscape) {
    return {
      type: "bar",
      x: card.labels,
      y: card.values,
      marker,
      width: 0.72,
      hovertemplate: "%{x}<br>%{y}<extra></extra>",
    };
  }
  return {
    type: "bar",
    orientation: "h",
    y: card.labels,
    x: card.values,
    marker,
    width: 0.72,
    hovertemplate: "%{y}<br>%{x}<extra></extra>",
  };
}

function layoutOf(card: Card, axis: AxisLock, landscape: boolean) {
  const ticks = {
    tickmode: "array" as const,
    tickvals: axis.ticks,
    ticktext: axis.ticks.map((tick) => formatTick(tick, axis.decimals)),
    range: axis.range,
    gridcolor: "#ecebe6",
    zeroline: true,
    zerolinecolor: "#c96b5a",
    zerolinewidth: 1,
    showline: false,
    tickfont: { family: "DM Mono, ui-monospace, monospace", size: 10, color: "#6b6860" },
  };
  const category = {
    tickfont: { family: "DM Sans, Noto Sans TC, sans-serif", size: 10, color: "#33403f" },
    showgrid: false,
    automargin: true,
    ...(landscape ? {} : { autorange: "reversed" as const }),
  };
  return {
    margin: landscape ? { l: 40, r: 8, t: 8, b: 36 } : { l: 8, r: 12, t: 6, b: 28 },
    paper_bgcolor: "#ffffff",
    plot_bgcolor: "#ffffff",
    font: { family: "DM Sans, Noto Sans TC, sans-serif", color: "#33403f", size: 11 },
    showlegend: false,
    bargap: 0.28,
    xaxis: landscape ? category : ticks,
    yaxis: landscape ? ticks : category,
    hoverlabel: {
      bgcolor: "#ffffff",
      bordercolor: "#dbd9d3",
      font: { family: "DM Mono, ui-monospace, monospace", size: 11, color: "#1e1d1a" },
    },
    title: { text: "" },
  };
}

function SpecSvg({
  card,
  colors,
  axis,
  landscape,
}: {
  card: Card;
  colors: string[];
  axis: AxisLock;
  landscape: boolean;
}) {
  const width = 640;
  const height = landscape ? 156 : Math.min(200, 22 + card.labels.length * 22);
  if (landscape) return <SvgBarsV card={card} colors={colors} axis={axis} width={width} height={height} />;
  return <SvgBarsH card={card} colors={colors} axis={axis} width={width} height={height} />;
}

function SvgBarsV({
  card,
  colors,
  axis,
  width,
  height,
}: {
  card: Card;
  colors: string[];
  axis: AxisLock;
  width: number;
  height: number;
}) {
  const pad = { l: 44, r: 8, t: 10, b: 28 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const [lo, hi] = axis.range;
  const yOf = (value: number) => pad.t + (1 - (value - lo) / (hi - lo || 1)) * plotH;
  const slot = plotW / card.values.length;
  const barW = slot * 0.72;
  const zero = yOf(0);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full" role="img" aria-label={card.title}>
      {axis.ticks.map((tick) => (
        <g key={tick}>
          <line x1={pad.l} x2={width - pad.r} y1={yOf(tick)} y2={yOf(tick)} stroke="#ecebe6" />
          <text x={pad.l - 4} y={yOf(tick) + 3} textAnchor="end" fill="#6b6860" fontSize="10" fontFamily="DM Mono, monospace">
            {formatTick(tick, axis.decimals)}
          </text>
        </g>
      ))}
      <line x1={pad.l} x2={width - pad.r} y1={zero} y2={zero} stroke="#c96b5a" />
      {card.values.map((value, index) => {
        const x = pad.l + slot * index + (slot - barW) / 2;
        const y = yOf(value);
        const top = Math.min(y, zero);
        return (
          <g key={card.labels[index]}>
            <rect x={x} y={top} width={barW} height={Math.max(1, Math.abs(y - zero))} fill={colors[index % colors.length]} fillOpacity="0.88" />
            <text x={x + barW / 2} y={height - 8} textAnchor="middle" fill="#33403f" fontSize="10" fontFamily="DM Sans, Noto Sans TC, sans-serif">
              {card.labels[index]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function SvgBarsH({
  card,
  colors,
  axis,
  width,
  height,
}: {
  card: Card;
  colors: string[];
  axis: AxisLock;
  width: number;
  height: number;
}) {
  const pad = { l: 108, r: 12, t: 6, b: 18 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const [lo, hi] = axis.range;
  const xOf = (value: number) => pad.l + ((value - lo) / (hi - lo || 1)) * plotW;
  const slot = plotH / card.values.length;
  const barH = slot * 0.72;
  const zero = xOf(0);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full" role="img" aria-label={card.title}>
      {axis.ticks.map((tick) => (
        <g key={tick}>
          <line x1={xOf(tick)} x2={xOf(tick)} y1={pad.t} y2={height - pad.b} stroke="#ecebe6" />
          <text x={xOf(tick)} y={height - 6} textAnchor="middle" fill="#6b6860" fontSize="10" fontFamily="DM Mono, monospace">
            {formatTick(tick, axis.decimals)}
          </text>
        </g>
      ))}
      <line x1={zero} x2={zero} y1={pad.t} y2={height - pad.b} stroke="#c96b5a" />
      {card.values.map((value, index) => {
        const y = pad.t + slot * index + (slot - barH) / 2;
        const x = xOf(value);
        const left = Math.min(x, zero);
        return (
          <g key={card.labels[index]}>
            <text x={pad.l - 6} y={y + barH / 2 + 3} textAnchor="end" fill="#33403f" fontSize="10" fontFamily="DM Sans, Noto Sans TC, sans-serif">
              {card.labels[index]}
            </text>
            <rect x={left} y={y} width={Math.max(1, Math.abs(x - zero))} height={barH} fill={colors[index % colors.length]} fillOpacity="0.88" />
          </g>
        );
      })}
    </svg>
  );
}

export function PlotlyBoard({ view }: { view: View }) {
  const frame = useRef<HTMLDivElement>(null);
  const width = useWidth(frame);
  const [comboId, setComboId] = useState("snsDeep");
  const combo = COMBOS.find((item) => item.id === comboId) ?? COMBOS[0];
  const cards = useMemo(() => cardsFromView(view), [view]);
  const longLabels = cards.some((card) => card.labels.some((label) => label.length > 8));
  const cols = width < 700 ? 1 : !longLabels && width >= 1100 ? 4 : 2;
  const used = Math.min(cols, Math.max(cards.length, 1));
  const landscape = cols > 1 && !longLabels;

  return (
    <section ref={frame} className="border-t border-line bg-paper px-2 py-2">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="font-display text-sm font-extrabold text-ink">Plotly</h3>
        <span className="font-mono text-eb text-mute">{cols === 1 ? "直向" : `橫向 ${used} 欄`}</span>
        <div className="flex flex-wrap gap-1">
          {COMBOS.map((item) => {
            const on = item.id === combo.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setComboId(item.id)}
                aria-pressed={on}
                className={`inline-flex h-11 items-center gap-1 border px-2 font-mono text-eb ${
                  on ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink-2"
                }`}
              >
                <span className="flex">
                  {item.colors.slice(0, 5).map((color) => (
                    <i key={color} className="size-2.5" style={{ background: color }} />
                  ))}
                </span>
                {item.name}
              </button>
            );
          })}
        </div>
      </div>
      {cards.length === 0 ? (
        <p className="px-1 py-6 text-sm text-mute">沒有序列。不補假資料。</p>
      ) : (
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${used}, minmax(0, 1fr))` }}>
          {cards.map((card) => (
            <ChartCard key={card.id} card={card} colors={combo.colors} landscape={landscape} />
          ))}
        </div>
      )}
    </section>
  );
}
