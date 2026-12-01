/** Spec thumbnails. Geometry only — the live stack uses computed series. */

type Props = { kind: string; colors: string[]; fill: number; grid: boolean; width?: number };

const W = 168;
const H = 72;

export const GLYPH_COVERED = new Set([
  "line", "area", "bar", "hbar", "scatter",
  "sarea", "sbar", "sbar100",
  "multi", "gbar",
  "dline", "dbarline",
  "evtmx", "corrheat", "brush", "map",
  "roll", "rollcorr", "rollsharpe", "sortino", "radar", "alpha",
  "econcal", "consensus", "backtest", "intraday", "candle", "spotfut",
]);

export function Glyph({ kind, colors, fill, grid, width = 1 }: Props) {
  const c = (index: number) => colors[index % colors.length] ?? "#4c78a8";
  const ink = "#6b6860";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-hidden="true">
      {grid && [18, 36, 54].map((y) => <line key={y} x1="8" x2={W - 8} y1={y} y2={y} stroke="#ecebe6" />)}
      <Body kind={kind} c={c} fill={fill} width={width} ink={ink} />
    </svg>
  );
}

function Body({ kind, c, fill, width, ink }: { kind: string; c: (i: number) => string; fill: number; width: number; ink: string }) {
  if (kind === "bar" || kind === "hbar" || kind === "backtest" || kind === "consensus") {
    const vals = [40, 62, 48, 70, 55, 78, 44, 66];
    if (kind === "hbar") {
      return (
        <g>
          {vals.slice(0, 5).map((value, index) => (
            <rect key={index} x="28" y={8 + index * 12} width={value} height="8" fill={c(index)} fillOpacity="0.9" />
          ))}
        </g>
      );
    }
    return (
      <g>
        {vals.map((value, index) => (
          <rect key={index} x={12 + index * 19} y={H - 8 - value * 0.7} width="12" height={value * 0.7} fill={c(index)} fillOpacity="0.9" />
        ))}
      </g>
    );
  }
  if (kind === "area" || kind === "dline" || kind === "stack" || kind === "sarea") {
    return (
      <g>
        <path d="M8,58 L28,46 L48,50 L68,32 L88,36 L108,22 L128,28 L148,16 L160,18 L160,64 L8,64 Z" fill={c(0)} fillOpacity={fill} />
        <path d="M8,58 L28,46 L48,50 L68,32 L88,36 L108,22 L128,28 L148,16 L160,18" fill="none" stroke={c(0)} strokeWidth={width} />
        {(kind === "dline" || kind === "stack" || kind === "sarea") && (
          <path d="M8,50 L40,42 L70,48 L100,30 L130,34 L160,24" fill="none" stroke={c(1)} strokeWidth={width} />
        )}
      </g>
    );
  }
  if (kind === "scatter") {
    return (
      <g>
        {[20, 36, 52, 70, 90, 110, 128, 146].map((x, index) => (
          <circle key={x} cx={x} cy={58 - ((index * 17) % 40)} r="3" fill={c(index)} fillOpacity="0.9" />
        ))}
      </g>
    );
  }
  if (kind === "sbar" || kind === "sbar100" || kind === "gbar" || kind === "instbar" || kind === "bar2") {
    return (
      <g>
        {Array.from({ length: 7 }, (_, index) => {
          const x = 14 + index * 22;
          if (kind === "gbar") {
            return (
              <g key={index}>
                <rect x={x} y={30} width="8" height="34" fill={c(0)} />
                <rect x={x + 8} y={40} width="8" height="24" fill={c(1)} />
              </g>
            );
          }
          const a = 16 + (index % 3) * 6;
          const b = 12 + (index % 4) * 4;
          const d = kind === "bar2" || kind === "instbar" ? 10 : 0;
          return (
            <g key={index}>
              <rect x={x} y={H - 8 - a - b} width="14" height={b} fill={c(1)} fillOpacity="0.9" />
              <rect x={x} y={H - 8 - a} width="14" height={a} fill={c(0)} fillOpacity="0.9" />
              {d > 0 && <rect x={x} y={H - 8} width="14" height={d} fill={c(2)} fillOpacity="0.55" />}
            </g>
          );
        })}
      </g>
    );
  }
  if (kind === "dual" || kind === "dbarline" || kind === "spotfut" || kind === "alpha" || kind === "multiline" || kind === "ridgeline") {
    return (
      <g>
        <path d="M8,54 L40,40 L72,44 L104,28 L136,32 L160,18" fill="none" stroke={c(0)} strokeWidth={width} />
        <path d="M8,28 L40,34 L72,22 L104,30 L136,16 L160,24" fill="none" stroke={c(1)} strokeWidth={width} strokeDasharray={kind === "spotfut" ? "3 2" : undefined} />
        {kind === "ridgeline" && <path d="M8,64 L40,58 L72,60 L104,50 L136,54 L160,46" fill="none" stroke={c(2)} strokeWidth={width} />}
        {kind === "dbarline" && [0, 1, 2, 3, 4, 5].map((index) => (
          <rect key={index} x={16 + index * 24} y={40} width="10" height={20 - index} fill={c(2)} fillOpacity={fill} />
        ))}
      </g>
    );
  }
  if (kind === "heat" || kind === "corrheat") {
    return (
      <g>
        {Array.from({ length: 25 }, (_, index) => {
          const col = index % 5;
          const row = Math.floor(index / 5);
          if (kind === "corrheat" && col > row) return null;
          const t = ((col * 3 + row * 5) % 10) / 10;
          return <rect key={index} x={18 + col * 26} y={8 + row * 12} width="24" height="10" fill={t > 0.55 ? c(0) : c(2)} fillOpacity={0.35 + t * 0.6} />;
        })}
      </g>
    );
  }
  if (kind === "candle" || kind === "intraday") {
    return (
      <g>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => {
          const up = index % 3 !== 1;
          const x = 16 + index * 18;
          const top = 16 + (index % 4) * 4;
          const body = 16 + (index % 3) * 6;
          return (
            <g key={index}>
              <line x1={x + 5} x2={x + 5} y1={top} y2={top + body + 14} stroke={up ? "#c96b5a" : "#5a9e6f"} />
              <rect x={x} y={top + 6} width="10" height={body} fill={up ? "#c96b5a" : "#5a9e6f"} fillOpacity="0.85" />
            </g>
          );
        })}
      </g>
    );
  }
  if (kind === "waterfall") {
    const steps = [46, 10, 8, -12, 6];
    let y = 16;
    return (
      <g>
        {steps.map((step, index) => {
          const h = Math.abs(step);
          const top = step >= 0 ? y : y - h;
          const node = <rect key={index} x={16 + index * 28} y={top} width="16" height={h} fill={step >= 0 ? "#c96b5a" : "#5a9e6f"} />;
          y = step >= 0 ? y + 0 : y;
          y += step >= 0 ? 0 : 0;
          return node;
        })}
      </g>
    );
  }
  if (kind === "gauge") {
    return (
      <g>
        <path d="M24,58 A60,60 0 0 1 144,58" fill="none" stroke="#ecebe6" strokeWidth="8" />
        <path d="M24,58 A60,60 0 0 1 96,16" fill="none" stroke="#c4943a" strokeWidth="8" />
        <circle cx="84" cy="58" r="3" fill={ink} />
      </g>
    );
  }
  if (kind === "radar") {
    return (
      <g>
        <polygon points="84,12 132,40 116,66 52,66 36,40" fill={c(0)} fillOpacity={fill} stroke={c(0)} />
        <polygon points="84,24 116,42 106,60 62,60 52,42" fill="none" stroke={c(1)} />
      </g>
    );
  }
  if (kind === "geo" || kind === "map") {
    return (
      <g>
        <ellipse cx="84" cy="36" rx="64" ry="26" fill="#ecebe6" />
        {[[40, 34], [70, 28], [100, 40], [124, 30], [90, 48]].map(([x, y], index) => (
          <circle key={index} cx={x} cy={y} r={3 + index} fill={index % 2 ? "#5a9e6f" : "#c96b5a"} />
        ))}
      </g>
    );
  }
  if (kind === "evtmx" || kind === "econcal" || kind === "brush") {
    return (
      <g>
        <path d="M8,40 L160,28" fill="none" stroke={c(0)} strokeWidth={width} />
        {[28, 64, 96, 130].map((x, index) => (
          <line key={x} x1={x} x2={x} y1="12" y2="64" stroke={index % 2 ? "#c96b5a" : "#9c9890"} strokeDasharray="2 2" />
        ))}
      </g>
    );
  }
  if (kind === "multi") {
    return (
      <g>
        {[0, 1, 2, 3].map((index) => (
          <path key={index} d={`M${8 + (index % 2) * 80},${28 + Math.floor(index / 2) * 32} l16,-8 l16,6 l16,-10 l20,4`} fill="none" stroke={c(index)} strokeWidth={width} />
        ))}
      </g>
    );
  }
  if (kind === "line" || kind === "roll" || kind === "rollcorr" || kind === "rollsharpe" || kind === "sortino") {
    const wave = kind === "rollcorr" || kind === "sortino";
    return (
      <g>
        <path d="M8,50 L36,42 L64,46 L92,24 L120,30 L160,14" fill="none" stroke={c(0)} strokeWidth={width} />
        {kind !== "line" && (
          <path d={wave ? "M8,40 L36,48 L64,36 L92,44 L120,32 L160,46" : "M8,58 L36,54 L64,52 L92,40 L120,38 L160,28"} fill="none" stroke={c(1)} strokeWidth={width} strokeDasharray={kind === "sortino" || kind === "rollsharpe" ? "3 2" : undefined} />
        )}
      </g>
    );
  }
  return <path d="M8,50 L36,42 L64,46 L92,24 L120,30 L160,14" fill="none" stroke={c(0)} strokeWidth={width} />;
}

export function CardMark({ id }: { id: string }) {
  return (
    <svg className="via-mark" viewBox="0 0 16 16" aria-hidden="true">
      <MarkShape id={id} />
    </svg>
  );
}

function MarkShape({ id }: { id: string }) {
  if (id === "px" || id === "收盤" || id === "model" || id === "actual") return <path d="M2 11 L5 8 L8 10 L14 4" />;
  if (id === "漲跌" || id === "幅度" || id === "gap" || id === "edge") return <path d="M3 12 L8 4 L13 12" />;
  if (id === "成交量" || id === "tier" || id === "nodes") return <path d="M3 13 V9 M8 13 V5 M13 13 V8" />;
  if (id === "etf" || id === "vdf") return <path d="M3 3 H13 V13 H3 Z M3 8 H13" />;
  if (id === "vcgc" || id === "gate" || id === "lock") return <path d="M5 3 H3 V13 H5 M11 3 H13 V13 H11" />;
  return <path d="M3 4 H10 M3 8 H13 M3 12 H7" />;
}
