import { useState } from "react";
import {
  ALIGN_ROWS,
  AXIS_MODES,
  CHART_SPEC,
  CL_CARDS,
  CL_CATS,
  COV_COLS,
  COV_ROWS,
  DATA_RULES,
  LAYOUT_RULES,
  HIERARCHY_RULES,
  DATA_SOURCES,
  ENGINE_ROWS,
  MACRO,
  PLOTLY_MAP,
  REQUEST_CONTRACT,
  SPEC_PALS,
  SSOT_RULES,
  VAP_CHARTS,
  VAP_GROUPS,
  VAP_PALS,
  paletteColors,
} from "@/lib/via/registry";
import { LOCK_ID, lockDocument, type Overlay, type VapPrefs } from "@/lib/via/engine";
import { Glyph, GLYPH_COVERED } from "@/components/via/glyphs";
import { Resonance } from "@/components/via/resonance";

const TONE: Record<string, string> = { blue: "border-blue", violet: "border-violet", teal: "border-teal" };

export function SpecDesk({
  overlay,
  onVap,
  onStock,
}: {
  overlay: Overlay;
  onVap: (patch: Partial<VapPrefs>) => void;
  onStock: (patch: Partial<Overlay["stock"]>) => void;
}) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<(typeof CL_CATS)[number]>("全部");
  const [openMacro, setOpenMacro] = useState(MACRO[0].title);
  const [blocked, setBlocked] = useState(false);
  const needle = query.trim().toLowerCase();
  const colors = paletteColors(overlay.vap.visualLock ? "via" : overlay.vap.palette);
  const hit = (text: string) => !needle || text.toLowerCase().includes(needle);

  const cards = CL_CARDS.filter((card) => (cat === "全部" || card.cat === cat) && hit(`${card.no} ${card.title} ${card.note} ${card.cat}`));

  function pickPalette(id: string) {
    if (overlay.vap.visualLock && id !== "via") {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    onVap({ palette: id });
  }

  function toggleChart(id: string) {
    const has = overlay.vap.selected.includes(id);
    const next = has ? overlay.vap.selected.filter((item) => item !== id) : [...overlay.vap.selected, id];
    onVap({ selected: VAP_CHARTS.filter((chart) => next.includes(chart.id)).map((chart) => chart.id) });
  }

  function downloadSpec() {
    const payload = {
      ...lockDocument(),
      vap: overlay.vap,
      stock: { symbol: overlay.stock.symbol, period: overlay.stock.period, hidden: overlay.stock.hidden, order: overlay.stock.order, inst: overlay.stock.inst },
      chartSpec: CHART_SPEC,
      palettes: SPEC_PALS,
      engines: ENGINE_ROWS,
      macro: MACRO,
      library: CL_CARDS,
      coverage: COV_ROWS,
      vapCharts: VAP_CHARTS,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "VIA_Spec_Matrix.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="border-t border-line">
      <div className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-line bg-paper px-[9px] py-[5px]">
        {[
          ["axis", "矩陣"],
          ["color", "配色"],
          ["engine", "引擎"],
          ["macro", "總經"],
          ["lib", "圖庫卡"],
          ["vap", "VAP"],
          ["stack", "共振"],
        ].map(([id, label]) => (
          <a key={id} href={`#spec-${id}`} className="inline-flex h-11 shrink-0 items-center border border-line px-3 font-mono text-xs text-ink">
            {label}
          </a>
        ))}
        <button type="button" onClick={downloadSpec} className="ml-auto inline-flex h-11 shrink-0 items-center bg-ink px-3 font-mono text-xs text-paper">
          下載規格 JSON
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-[9px] py-[5px]">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋圖型、代碼、指標"
          aria-label="搜尋規格"
          className="h-11 min-w-0 flex-1 border border-line bg-paper px-3"
        />
        <span className="font-mono text-eb text-mute">{LOCK_ID}</span>
      </div>

      <section id="spec-axis" className="border-t border-line px-[9px] py-[9px]">
        <h3 className="font-display text-base font-extrabold">軸模式 × 圖類型</h3>
        <div className="mt-2 grid gap-2 lg:grid-cols-3">
          {AXIS_MODES.map((mode) => (
            <article key={mode.en} className={`border border-line border-t-2 bg-paper p-3 ${TONE[mode.tone]}`}>
              <h4 className="font-display text-sm font-extrabold">{mode.title}</h4>
              <p className="font-mono text-eb text-mute">{mode.en}</p>
              <ul className="mt-2 flex flex-col gap-1 text-sm text-ink-2">
                {mode.rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <div className="mt-3 overflow-x-auto border border-line">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <thead>
              <tr className="bg-paper-2 text-left font-mono text-eb text-mute">
                {["圖類型", "軸", "間隙", "框", "用途", "引擎"].map((label) => (
                  <th key={label} className="px-2 py-2 font-medium">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CHART_SPEC.filter((row) => hit(`${row.type} ${row.use} ${row.axis}`)).map((row) => (
                <tr key={row.type} className="border-t border-soft">
                  <td className="px-2 py-1.5 font-medium">{row.type}</td>
                  <td className="px-2 py-1.5">{row.axis}</td>
                  <td className="px-2 py-1.5 font-mono">{row.gap}</td>
                  <td className="px-2 py-1.5 font-mono">{row.border}</td>
                  <td className="px-2 py-1.5 text-mute">{row.use}</td>
                  <td className="px-2 py-1.5 font-mono">{row.engine}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="spec-color" className="border-t border-line px-[9px] py-[9px]">
        <h3 className="font-display text-base font-extrabold">Seaborn 配色</h3>
        <p className="font-mono text-eb text-mute">類別區分序列，連續用在熱力，發散用在中心對比。同數據同色。</p>
        <ul className="mt-2 flex flex-col gap-2">
          {SPEC_PALS.filter((palette) => hit(`${palette.name} ${palette.kind} ${palette.note}`)).map((palette) => (
            <li key={palette.id} className="flex flex-wrap items-center gap-2">
              <span className="w-16 font-mono text-xs">{palette.name}</span>
              <span className="inline-flex overflow-hidden border border-line">
                {palette.colors.map((hex) => (
                  <i key={hex} className="block h-6 w-7" style={{ background: hex }} title={hex} />
                ))}
              </span>
              <span className="font-mono text-eb text-mute">{palette.kind} · {palette.note}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="spec-engine" className="border-t border-line px-[9px] py-[9px]">
        <h3 className="font-display text-base font-extrabold">動態 Plotly / 靜態 Matplotlib</h3>
        <div className="mt-2 overflow-x-auto border border-line">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <thead>
              <tr className="bg-paper-2 text-left font-mono text-eb text-mute">
                <th className="px-2 py-2 font-medium">項目</th>
                <th className="px-2 py-2 font-medium">Plotly</th>
                <th className="px-2 py-2 font-medium">Matplotlib</th>
              </tr>
            </thead>
            <tbody>
              {ENGINE_ROWS.filter((row) => hit(`${row.item} ${row.plotly} ${row.mpl}`)).map((row) => (
                <tr key={row.item} className="border-t border-soft">
                  <td className="px-2 py-1.5 font-medium">{row.item}</td>
                  <td className="px-2 py-1.5">{row.plotly}</td>
                  <td className="px-2 py-1.5">{row.mpl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="spec-macro" className="border-t border-line px-[9px] py-[9px]">
        <h3 className="font-display text-base font-extrabold">總經恆等式</h3>
        <p className="mt-1 border border-violet bg-paper px-[9px] py-[5px] text-center font-mono text-sm">GDP ＝ C ＋ I ＋ G ＋ ( X − M )</p>
        <ul className="mt-2 flex flex-col gap-1">
          {MACRO.filter((node) => hit(`${node.title} ${node.leaves.map((leaf) => leaf.name).join(" ")}`)).map((node) => {
            const open = openMacro === node.title;
            return (
              <li key={node.title} className="border border-line bg-paper">
                <button type="button" className="flex h-11 w-full items-center gap-2 px-3 text-left" onClick={() => setOpenMacro(open ? "" : node.title)}>
                  <span className="font-mono text-violet">{open ? "−" : "+"}</span>
                  <span className="font-display text-sm font-extrabold">{node.title}</span>
                  <span className="font-mono text-eb text-mute">{node.en}</span>
                  <span className="ml-auto font-mono text-xs text-up">{node.weight}</span>
                </button>
                {open && (
                  <ul className="border-t border-soft px-[9px] py-[5px]">
                    {node.leaves.map((leaf) => (
                      <li key={leaf.key} className="flex gap-2 py-1 text-sm">
                        <span className="w-20 shrink-0 font-mono text-teal">{leaf.key}</span>
                        <span>{leaf.name}</span>
                        <span className="font-mono text-eb text-mute">{leaf.en}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section id="spec-lib" className="border-t border-line px-[9px] py-[9px]">
        <h3 className="font-display text-base font-extrabold">圖庫卡</h3>
        <div className="mt-2 flex flex-wrap gap-1">
          {CL_CATS.map((item) => (
            <button key={item} type="button" onClick={() => setCat(item)} className={`h-11 border px-3 font-mono text-xs ${cat === item ? "border-ink bg-ink text-paper" : "border-line"}`}>
              {item}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {DATA_SOURCES.map((source) => (
            <span key={source} className="inline-flex h-8 items-center border border-line px-2 font-mono text-eb text-mute">{source}</span>
          ))}
        </div>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <li key={card.id} className={`min-w-0 border bg-paper ${overlay.vap.frame ? "border-line" : "border-transparent"}`}>
              <header className="flex items-baseline gap-2 border-b border-soft px-2 py-1">
                <span className="font-mono text-eb text-paper bg-ink px-1">{card.no}</span>
                <h4 className="truncate font-display text-sm font-extrabold">{card.title}</h4>
                <span className="ml-auto shrink-0 font-mono text-eb text-mute">{card.cat}</span>
              </header>
              <div className="h-20 bg-paper">
                <Glyph kind={card.kind} colors={colors} fill={overlay.vap.fillOpacity} grid={overlay.vap.grid} width={overlay.vap.lineWidth} />
              </div>
              <p className="px-2 py-1 text-sm text-mute">{card.note}</p>
              <p className="px-2 pb-2 font-mono text-eb text-mute">{card.src}</p>
            </li>
          ))}
        </ul>
        <div className="mt-3 overflow-x-auto border border-line">
          <table className="w-full min-w-[48rem] border-collapse text-sm">
            <thead>
              <tr className="bg-paper-2 text-left font-mono text-eb text-mute">
                <th className="px-2 py-2 font-medium">頁面</th>
                {COV_COLS.map((col) => (
                  <th key={col} className="px-1 py-2 text-center font-medium">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COV_ROWS.filter((row) => hit(row.file)).map((row) => (
                <tr key={row.file} className="border-t border-soft">
                  <td className="whitespace-nowrap px-2 py-1">{row.file}</td>
                  {row.marks.map((mark, index) => (
                    <td key={COV_COLS[index]} className={`px-1 py-1 text-center font-mono ${mark ? "text-down" : "text-mute-2"}`}>{mark ? "✓" : "·"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <pre className="mt-3 overflow-x-auto bg-ink p-3 font-mono text-xs text-paper">{REQUEST_CONTRACT}</pre>
      </section>

      <section id="spec-vap" className="border-t border-line px-[9px] py-[9px]">
        <h3 className="font-display text-base font-extrabold">VAP 完成</h3>
        <VapGate vap={overlay.vap} />
        <h3 className="mt-4 font-display text-base font-extrabold">VAP 圖庫預設</h3>
        <p className="font-mono text-eb text-mute">勾選入庫。留在鎖定時，配色固定 VIA。改預設會讓指紋變髒，需再同步。</p>
        <label className="mt-2 flex h-11 items-center gap-2 border border-violet bg-paper px-3 text-sm">
          <input
            type="checkbox"
            checked={overlay.vap.visualLock}
            onChange={(event) => {
              setBlocked(false);
              onVap(event.target.checked ? { visualLock: true, palette: "via" } : { visualLock: false });
            }}
          />
          視覺鎖定
        </label>
        {blocked && <p className="mt-1 text-sm text-up">鎖定中。配色維持 VIA。</p>}
        <div className="mt-2 flex flex-wrap gap-1">
          {VAP_PALS.map((palette) => {
            const on = (overlay.vap.visualLock ? "via" : overlay.vap.palette) === palette.id;
            return (
              <button key={palette.id} type="button" onClick={() => pickPalette(palette.id)} className={`inline-flex h-11 items-center gap-1 border px-2 ${on ? "border-ink" : "border-line"}`}>
                <span className="inline-flex">
                  {palette.colors.slice(0, 6).map((hex) => (
                    <i key={hex} className="block h-4 w-3" style={{ background: hex }} />
                  ))}
                </span>
                <span className="font-mono text-xs">{palette.name}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Num label="線粗" value={overlay.vap.lineWidth} min={0.5} max={6} step={0.5} onChange={(lineWidth) => onVap({ lineWidth })} />
          <Num label="填色" value={overlay.vap.fillOpacity} min={0} max={1} step={0.05} onChange={(fillOpacity) => onVap({ fillOpacity })} />
          <Num label="線透明" value={overlay.vap.lineOpacity} min={0} max={1} step={0.05} onChange={(lineOpacity) => onVap({ lineOpacity })} />
          <div className="flex items-end gap-2">
            <button type="button" className={`h-11 flex-1 border ${overlay.vap.frame ? "border-ink bg-ink text-paper" : "border-line"}`} onClick={() => onVap({ frame: !overlay.vap.frame })}>外框</button>
            <button type="button" className={`h-11 flex-1 border ${overlay.vap.grid ? "border-ink bg-ink text-paper" : "border-line"}`} onClick={() => onVap({ grid: !overlay.vap.grid })}>格線</button>
          </div>
        </div>
        {VAP_GROUPS.map((group) => (
          <div key={group.id} className="mt-3">
            <h4 className="font-display text-sm font-extrabold">{group.title} <span className="font-mono text-eb font-medium text-mute">{group.en}</span></h4>
            <ul className="mt-1 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {group.charts.filter((chart) => hit(`${chart.code} ${chart.title} ${group.title}`)).map((chart) => {
                const on = overlay.vap.selected.includes(chart.id);
                return (
                  <li key={chart.id} className={`border bg-paper ${on ? "border-ink" : "border-line"}`}>
                    <label className="flex cursor-pointer items-center gap-2 px-2 py-1">
                      <input type="checkbox" checked={on} onChange={() => toggleChart(chart.id)} aria-label={chart.title} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{chart.title}</span>
                        <span className="font-mono text-eb text-violet">{chart.code}</span>
                      </span>
                    </label>
                    <div className="h-16">
                      <Glyph kind={chart.id} colors={colors} fill={overlay.vap.fillOpacity} grid={overlay.vap.grid} width={overlay.vap.lineWidth} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div>
            <h4 className="font-display text-sm font-extrabold">對齊</h4>
            <ul className="mt-1 text-sm">
              {ALIGN_ROWS.map((row) => (
                <li key={row.ext} className="border-b border-soft py-1">
                  <span className="font-medium">{row.ext}</span>
                  <span className="ml-2 font-mono text-eb text-violet">{row.via}</span>
                  <span className="mt-0.5 block text-mute">{row.note}</span>
                </li>
              ))}
            </ul>
            <h4 className="mt-3 font-display text-sm font-extrabold">Plotly 對照</h4>
            <ul className="mt-1 font-mono text-xs text-ink-2">
              {PLOTLY_MAP.map((line) => (
                <li key={line} className="border-b border-soft py-1">{line}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-display text-sm font-extrabold">版面</h4>
            <ul className="mt-1 text-sm text-ink-2">
              {LAYOUT_RULES.map((rule) => (
                <li key={rule} className="border-b border-soft py-1">{rule}</li>
              ))}
            </ul>
            <h4 className="mt-3 font-display text-sm font-extrabold">層級</h4>
            <ul className="mt-1 text-sm text-ink-2">
              {HIERARCHY_RULES.map((rule) => (
                <li key={rule} className="border-b border-soft py-1">{rule}</li>
              ))}
            </ul>
            <h4 className="mt-3 font-display text-sm font-extrabold">資料規則</h4>
            <ul className="mt-1 text-sm text-ink-2">
              {DATA_RULES.map((rule) => (
                <li key={rule} className="border-b border-soft py-1">{rule}</li>
              ))}
            </ul>
            <h4 className="mt-3 font-display text-sm font-extrabold">SSOT 規則</h4>
            <ul className="mt-1 font-mono text-xs">
              {SSOT_RULES.map((rule) => (
                <li key={rule.key} className="flex justify-between gap-2 border-b border-soft py-1">
                  <span>{rule.key}</span>
                  <span className="text-mute">{rule.rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="spec-stack" className="border-t border-line">
        <header className="px-3 pt-3">
          <h3 className="font-display text-base font-extrabold">台股共振堆疊</h3>
          <p className="font-mono text-eb text-mute">十四層共享交易日。固定層不可收合。其餘可收合、上下移動。</p>
        </header>
        <Resonance stock={overlay.stock} onStock={onStock} />
      </section>
    </div>
  );
}

function VapGate({ vap }: { vap: VapPrefs }) {
  const codes = VAP_CHARTS.map((chart) => chart.code);
  const numbers = new Set(codes.map((code) => Number(code.slice(-2))));
  const missing = Array.from({ length: 28 }, (_, index) => index + 1).filter((n) => !numbers.has(n));
  const bare = VAP_CHARTS.filter((chart) => !GLYPH_COVERED.has(chart.id));
  const known = vap.selected.every((id) => VAP_CHARTS.some((chart) => chart.id === id));
  const checks = [
    { label: "圖庫 01–28", ok: VAP_CHARTS.length === 28 && missing.length === 0 && new Set(codes).size === codes.length },
    { label: "每張有示意", ok: bare.length === 0 },
    { label: "視覺鎖在 VIA", ok: vap.visualLock && vap.palette === "via" },
    { label: "28 張都入庫", ok: known && vap.selected.length === VAP_CHARTS.length },
  ];
  const done = checks.every((item) => item.ok);
  return (
    <div className="mt-2 border border-line">
      <p className="border-b border-line px-[9px] py-[5px] font-mono text-[10px]">{done ? "完成" : "未完成"} · 繪圖 · 視覺 · 模板</p>
      <ul>
        {checks.map((item) => (
          <li key={item.label} className="flex justify-between border-b border-soft px-[9px] py-[4px] font-mono text-[10px]">
            <span>{item.label}</span>
            <span className={item.ok ? "text-down" : "text-up"}>{item.ok ? "過" : "缺"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Num({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void }) {
  return (
    <label className="font-mono text-eb text-mute">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)));
        }}
        className="mt-1 h-11 w-full border border-line bg-paper px-2 font-mono text-sm text-ink"
      />
    </label>
  );
}
