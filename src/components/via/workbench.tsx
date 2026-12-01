import { VqgDesk, VqgDefinitions, VqgInputs, VqgSystems } from "@/components/via/vqg-desk";
import type { VqgPrefs } from "@/lib/vqg/contract";
import { useMemo, useRef, useState, useEffect } from "react";
import { RefreshCw, Unplug } from "lucide-react";
import {
  CATALOG,
  DEFAULT_OVERLAY,
  FACTORS,
  LOCK_ID,
  SERVICES,
  adapt,
  buildRaw,
  initialBindings,
  initialJournal,
  lockDocument,
  syncTemplate,
  viewMatchesBinding,
  formatFigure,
  type Binding,
  type JournalEntry,
  type Lamp,
  type Overlay,
  type Panel,
  type StockPrefs,
  type TemplateId,
  type Tone,
  type VapPrefs,
  type View,
} from "@/lib/via/engine";
import { PlotlyBoard } from "@/components/via/plotly-board";
import { SpecDesk } from "@/components/via/spec-desk";
import { HubDesk, ForwardBoard, type BoardPane } from "@/components/via/hub-desk";
import { Resonance } from "@/components/via/resonance";
import { SystemsDesk } from "@/components/via/systems-desk";
import { TwDesk } from "@/components/via/tw-desk";
import { seriesFor } from "@/lib/via/stock";

const TONE: Record<Tone, string> = {
  up: "text-up",
  down: "text-down",
  amber: "text-amber",
  blue: "text-blue",
  teal: "text-teal",
  red: "text-red",
  mute: "text-mute",
  ink: "text-ink",
  green: "text-green",
  rose: "text-rose",
};

const LAMP_TEXT: Record<Lamp, string> = {
  GREEN: "綠",
  YELLOW: "黃",
  RED: "紅",
  GRAY: "灰",
};

const LAMP_CLASS: Record<Lamp, string> = {
  GREEN: "bg-green/15 text-green",
  YELLOW: "bg-amber/15 text-amber",
  RED: "bg-red/15 text-red",
  GRAY: "bg-soft text-mute",
};

const NEXT_LAMP: Record<Lamp, Lamp> = {
  GREEN: "YELLOW",
  YELLOW: "RED",
  RED: "GRAY",
  GRAY: "GREEN",
};

const SYSTEM_GATES: { id: string; name: string; owner: string; lamp: Lamp; detail: string }[] = [
  { id: "vap", name: "VAP", owner: "繪圖", lamp: "YELLOW", detail: "介面已整合 · 待畫面驗收" },
  { id: "vcgc", name: "VCGC", owner: "治理", lamp: "GRAY", detail: "本輪治理收據未接" },
  { id: "vdf", name: "VDF", owner: "資料", lamp: "GRAY", detail: "待讀取Parquet來源" },
  { id: "vrn", name: "VRN", owner: "擷取", lamp: "GRAY", detail: "本輪未接實機收據" },
  { id: "vqg", name: "VQG", owner: "定義／計算", lamp: "YELLOW", detail: "候選核心 · 待正式驗收" },
];

type WorkPane = BoardPane | "stock" | "vqg" | "definitions" | "inputs" | "integration";

const PANES: { id: WorkPane; label: string }[] = [
  { id: "integration", label: "五系統" },
  { id: "vqg", label: "VQG資料" },
  { id: "definitions", label: "指標定義" },
  { id: "inputs", label: "原始資料清單" },
  { id: "stock", label: "示範個股" },
  { id: "group", label: "族群" },
  { id: "mkt", label: "大盤" },
  { id: "flow", label: "全球資金" },
  { id: "macro", label: "全球總經" },
];

function LampTag({ lamp }: { lamp: Lamp }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1 rounded-sm px-2 font-mono text-xs ${LAMP_CLASS[lamp]}`}>
      <i className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {LAMP_TEXT[lamp]}
    </span>
  );
}

function useStageMode() {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"stack" | "split">("stack");
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const watch = new ResizeObserver(() => {
      setMode(node.clientWidth >= 860 ? "split" : "stack");
    });
    watch.observe(node);
    setMode(node.clientWidth >= 860 ? "split" : "stack");
    return () => watch.disconnect();
  }, []);
  return { ref, mode };
}

export function Workbench() {
  const [active, setActive] = useState<TemplateId>("hub");
  const [overlay, setOverlay] = useState<Overlay>(DEFAULT_OVERLAY);
  const [bindings, setBindings] = useState(() => initialBindings(DEFAULT_OVERLAY));
  const [journal, setJournal] = useState<JournalEntry[]>(() => initialJournal(DEFAULT_OVERLAY));
  const [leftOn, setLeftOn] = useState(false);
  const [pane, setPane] = useState<WorkPane | null>("vqg");
  const [query, setQuery] = useState("");
  const [seq, setSeq] = useState(5);
  const stage = useStageMode();

  const raw = useMemo(() => buildRaw(active, overlay), [active, overlay]);
  const view = useMemo(() => adapt(raw), [raw]);
  const binding = bindings[active];
  const dirty = !viewMatchesBinding(binding, view);
  const candidatePane = ["vqg", "integration", "definitions", "inputs"].includes(pane ?? "");
  const headline = dirty || candidatePane ? "YELLOW" : view.gaps.some((gap) => gap.level === "YELLOW") ? "YELLOW" : view.stripped.length ? "YELLOW" : "GREEN";

  function push(entry: Omit<JournalEntry, "id" | "at">) {
    setSeq((n) => n + 1);
    setJournal((prev) => [
      { ...entry, id: `j-${seq}`, at: new Date().toLocaleString("zh-Hant", { hour12: false }) },
      ...prev,
    ].slice(0, 24));
  }

  function runSync(forceConflict: boolean) {
    const result = syncTemplate(bindings[active], view, forceConflict);
    setBindings((prev) => ({ ...prev, [active]: result.binding }));
    if (result.status !== "NOOP" || result.changed || forceConflict || view.stripped.length) {
      push({
        templateId: active,
        status: result.status,
        revision: result.binding.revision,
        fingerprint: result.status === "CONFLICT" ? binding?.fingerprint ?? "" : result.binding.fingerprint,
        note: result.note,
      });
    } else {
      push({
        templateId: active,
        status: "NOOP",
        revision: result.binding.revision,
        fingerprint: result.binding.fingerprint,
        note: result.note,
      });
    }
  }

  function downloadLock() {
    const blob = new Blob([JSON.stringify(lockDocument(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "VIA.VisualLock.v0100.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <div className="via-fixedhead">
        <div className="via-reson" />
        <div className="via-frame">
          <header className="via-head">
            <img src="/seal-li.png" alt="理" width={60} height={60} className="via-seal" />
            <div className="min-w-0">
              <p className="via-kicker">Veritas Intelligence Analytics</p>
              <h1 className="via-h1 truncate">
                {active === "tw-desk" ? "個股分析" : active === "spec-desk" ? "規格圖表" : active === "hub" ? "整合台" : active === "systems" ? "VAP" : view.title}
                {active === "tw-desk" && <span> 工作台</span>}
                {active === "spec-desk" && <span> 矩陣</span>}
                {active === "hub" && <span> 工作流</span>}
                {active === "systems" && <span> 繪圖</span>}
              </h1>
              <p className="via-sub">
                {active === "tw-desk" ? "市場 · 技術 · 基本 · 共識 · 籌碼 · 驗證" : active === "systems" ? "視覺鎖定 · 模板 · VCGC / VDF / VRN / VQG" : view.subtitle}
              </p>
            </div>
            <div className="via-headmeta">
              <p>
                <span className={binding?.docked ? "via-dot" : "via-dot off"} />
                {binding?.docked ? "已檢查" : "未對接"}
                <span className={binding?.docked ? "via-metaen" : "via-metaen off"}>{binding?.docked ? "VERIFIED" : "OPEN"}</span>
              </p>
              <p>版 {binding?.revision ?? 0}</p>
              <p>來源 {view.source}</p>
            </div>
          </header>
        </div>
      </div>
      <div className="via-frame">
      <div className="via-gov">
        <span className="via-pill">Visual Locked · {LOCK_ID}</span>
        <LampTag lamp={headline} />
        <span className="via-pill">版 {binding?.revision ?? 0}</span>
        <span className="via-ver">{binding?.docked ? "已對接" : "未對接"}</span>
      </div>

      <div className={`via-shell ${leftOn ? "is-left" : ""}`}>
        <aside className={`via-side ${leftOn ? "is-open" : ""}`}>
          <button type="button" className="via-sidetab" aria-expanded={leftOn} onClick={() => setLeftOn((open) => !open)}>
            <i className="via-caret" aria-hidden="true" />
            GATE
          </button>
          <div className="via-sidebody" aria-hidden={!leftOn}>
            <section className="border border-line bg-paper p-2.5">
              <h2 className="font-mono text-[8px] tracking-widest text-mute">系統 GATE</h2>
              <ul className="mt-1 flex flex-col gap-1">
                {SYSTEM_GATES.map((gate) => {
                  const lamp = overlay.lamps[gate.id] ?? gate.lamp;
                  return (
                    <li key={gate.id}>
                      <div
                        className="flex w-full items-baseline justify-between gap-2 border border-line px-2 py-1.5 text-left"
                      >
                        <span>
                          <span className="text-xs font-medium">{gate.name}</span>
                          <span className="mt-0.5 block font-mono text-[10px] text-mute">{gate.owner} · {gate.detail}</span>
                        </span>
                        <span className={`shrink-0 font-mono text-[10px] ${lamp === "GREEN" ? "text-down" : lamp === "RED" ? "text-up" : lamp === "YELLOW" ? "text-amber" : "text-mute"}`}>{LAMP_TEXT[lamp]}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="border border-line bg-paper p-2.5">
              <h2 className="font-mono text-[8px] tracking-widest text-mute">對接</h2>
              <ul className="mt-1 flex flex-col gap-1">
                {CATALOG.map((item) => {
                  const docked = Boolean(bindings[item.id]?.docked);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setActive(item.id);
                          setPane(null);
                          setQuery("");
                        }}
                        className={`flex w-full flex-col items-start gap-0.5 border px-2 py-1.5 text-left ${
                          active === item.id ? "border-ink bg-soft" : "border-line bg-paper"
                        }`}
                      >
                        <span className="text-xs font-medium">{item.name}</span>
                        <span className="font-mono text-[10px] text-mute">
                          {docked ? `已對接 版 ${bindings[item.id]?.revision}` : "未對接"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button type="button" onClick={() => runSync(false)} className="mt-2 inline-flex h-7 w-full items-center justify-center gap-1.5 bg-ink text-xs text-paper">
                <RefreshCw className="size-3.5" aria-hidden="true" />
                {binding?.docked ? "同步" : "對接並同步"}
              </button>
              <button type="button" onClick={() => runSync(true)} className="mt-1 h-7 w-full border border-line text-xs text-red" disabled={!binding?.docked}>
                製造衝突
              </button>
              <p className="mt-1 font-mono text-[10px] text-mute">{journal[0] ? `${journal[0].status} · 版 ${journal[0].revision}` : "尚無紀錄"}</p>
            </section>
          </div>
        </aside>

        <main ref={stage.ref} className="via-stage">
          <TemplateStage
            view={view}
            binding={binding}
            mode={stage.mode}
            query={query}
            onQuery={setQuery}
            dirty={dirty}
            overlay={overlay}
            onZ={(id, value) => setOverlay((prev) => ({ ...prev, fxZ: { ...prev.fxZ, [id]: value } }))}
            onLamp={(id) =>
              setOverlay((prev) => {
                const current = prev.lamps[id] ?? SERVICES.find((service) => service.id === id)?.lamp ?? "GRAY";
                return { ...prev, lamps: { ...prev.lamps, [id]: NEXT_LAMP[current] } };
              })
            }
            onPulse={() => setOverlay((prev) => ({ ...prev, pulse: prev.pulse + 1 }))}
            onVap={(patch) => setOverlay((prev) => ({ ...prev, vap: { ...prev.vap, ...patch } }))}
            onStock={(patch) => setOverlay((prev) => ({ ...prev, stock: { ...prev.stock, ...patch } }))}
            pane={pane}
            onPane={setPane}
            onDownload={downloadLock}
            onRevenue={(revenue) => setOverlay((prev) => ({ ...prev, engine: { ...prev.engine, revenue } }))}
            onVqg={(patch) => setOverlay((prev) => ({ ...prev, vqg: { ...prev.vqg, ...patch } }))}
            onEngine={(patch) => setOverlay((prev) => ({ ...prev, engine: { ...prev.engine, ...patch } }))}
            onClearExpected={() =>
              setBindings((prev) => {
                const item = prev[active];
                if (!item) return prev;
                return { ...prev, [active]: { ...item, expectedRevision: item.revision } };
              })
            }
          />
        </main>
      </div>
      </div>
    </div>
  );
}

function asThousands(raw: string): string {
  const n = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(n)) return formatFigure(raw);
  const k = n / 1000;
  const text = Math.abs(k) >= 100 ? k.toFixed(0) : k.toFixed(2);
  return `${formatFigure(text)}K`;
}

function CloseWash({ values, up }: { values: number[]; up: boolean }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 160;
  const height = 72;
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const y = height - ((value - min) / span) * (height - 6) - 3;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = points.join("");
  const color = up ? "#c96b5a" : "#5a9e6f";
  return (
    <svg className="via-wash" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={`${line} L${width},${height} L0,${height} Z`} fill={color} fillOpacity={0.4} />
      <path d={line} fill="none" stroke={color} strokeOpacity={0.8} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function TemplateStage({
  view,
  binding,
  mode,
  query,
  onQuery,
  dirty,
  overlay,
  onZ,
  onLamp,
  onPulse,
  onVap,
  onStock,
  onClearExpected,
  pane,
  onPane,
  onDownload,
  onRevenue,
  onEngine,
  onVqg,
}: {
  view: View;
  binding: Binding | undefined;
  mode: "stack" | "split";
  query: string;
  onQuery: (value: string) => void;
  dirty: boolean;
  overlay: Overlay;
  onZ: (id: string, value: number) => void;
  onLamp: (id: string) => void;
  onPulse: () => void;
  onVap: (patch: Partial<VapPrefs>) => void;
  onStock: (patch: Partial<StockPrefs>) => void;
  onClearExpected: () => void;
  pane: WorkPane | null;
  onPane: (pane: WorkPane | null) => void;
  onDownload: () => void;
  onRevenue: (revenue: Overlay["engine"]["revenue"]) => void;
  onEngine: (patch: Partial<Overlay["engine"]>) => void;
  onVqg: (patch: Partial<VqgPrefs>) => void;
}) {
  const integrationPane = pane === "vqg" || pane === "definitions" || pane === "inputs" || pane === "integration";
  const conflict = binding?.docked && binding.expectedRevision !== binding.revision;
  const closes = view.templateId === "tw-desk" ? seriesFor(overlay.stock.symbol, "20D").c : [];
  const dayUp = view.kpis.find((kpi) => kpi.id === "px")?.tone !== "down";
  return (
    <article className="border border-line bg-paper">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-3 py-[7px]">
        <div className="min-w-0">
          <p className="font-mono text-eb tracking-widest text-blue">{view.source}</p>
          <h2 className="font-display text-sm font-extrabold leading-tight">{view.title}</h2>
          <p className="font-mono text-eb text-mute">{view.subtitle}</p>
        </div>
        <p className="font-mono text-eb text-mute">
          {mode === "split" ? "橫向" : "直向"} · {dirty ? "未同步" : "完整內容已同步"}
        </p>
      </header>

      {view.stripped.length > 0 && (
        <p className="border-b border-line bg-amber/10 px-4 py-3 text-sm text-ink">
          已剝離 {view.stripped.map((item) => `${item.key}=${item.value}`).join(" · ")}。畫面仍用鎖定色。
        </p>
      )}
      {conflict && (
        <p className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-red/10 px-4 py-3 text-sm">
          <span>前置版 {binding?.expectedRevision} 與現版 {binding?.revision} 不符。下一次同步會拒絕寫入。</span>
          <button type="button" onClick={onClearExpected} className="h-11 border border-line bg-paper px-3">
            對回現版
          </button>
        </p>
      )}

      {!integrationPane && <p className="border-b border-line px-3 py-1 text-xs text-amber">既有示範模板／有日期的歷史快照；不是本機即時驗收狀態。</p>}
      {!integrationPane && <div className="via-scards" style={{ gridTemplateColumns: `repeat(${Math.max(view.kpis.length, 1)}, minmax(0, 1fr))` }}>
        {view.kpis.map((kpi, index) => (
          <div key={kpi.id} className="via-sc">
            {kpi.id === "px" && closes.length > 1 && <CloseWash values={closes} up={dayUp} />}
            <p className={`v ${TONE[kpi.tone] ?? ""}`}>{index === view.kpis.length - 1 ? asThousands(kpi.value) : formatFigure(kpi.value)}</p>
            <p className="l">{kpi.label}</p>
            <p className="h">{index === view.kpis.length - 1 ? `${kpi.hint} · 單位 K` : kpi.hint}</p>
          </div>
        ))}
      </div>}

      <div className="flex gap-1 overflow-x-auto border-b border-line px-3 py-1">
        {PANES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPane(item.id)}
            className={`h-7 shrink-0 border px-2 text-xs ${pane === item.id ? "border-ink bg-ink text-paper" : "border-line"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {pane === "integration" ? <VqgSystems /> : pane === "vqg" ? <VqgDesk prefs={overlay.vqg} onPrefs={onVqg} /> : pane === "definitions" ? <VqgDefinitions /> : pane === "inputs" ? <VqgInputs /> : pane === "stock" ? (
        <Resonance
          stock={overlay.stock}
          onStock={onStock}
          vap={overlay.vap}
          onVap={onVap}
          onDownload={onDownload}
          revenue={overlay.engine.revenue}
          onRevenue={onRevenue}
        />
      ) : pane ? (
        <ForwardBoard
          pane={pane}
          engine={overlay.engine}
          onEngine={onEngine}
        />
      ) : view.templateId === "spec-desk" ? (
        <SpecDesk overlay={overlay} onVap={onVap} onStock={onStock} />
      ) : view.templateId === "tw-desk" ? (
        <TwDesk overlay={overlay} onStock={onStock} />
      ) : view.templateId === "hub" ? (
        <HubDesk />
      ) : view.templateId === "systems" ? (
        <SystemsDesk />
      ) : (
        <PlotlyBoard view={view} />
      )}

      {view.templateId !== "spec-desk" && view.templateId !== "tw-desk" && view.templateId !== "hub" && view.templateId !== "systems" && (
      <div className={mode === "split" ? "grid grid-cols-2 gap-0" : "grid"}>
        <section className="border-t border-line p-3">
          {view.templateId === "usd-fx-rates" && (
            <div className="grid gap-2 sm:grid-cols-2">
              {FACTORS.map((factor) => {
                const value = overlay.fxZ[factor.id] ?? factor.z;
                return (
                  <label key={factor.id} className="text-xs text-mute">
                    <span className="flex justify-between font-mono">
                      <span>{factor.name}</span>
                      <span>{value > 0 ? "+" : ""}{value.toFixed(1)}</span>
                    </span>
                    <input
                      type="range"
                      min={-2}
                      max={2}
                      step={0.1}
                      value={value}
                      aria-label={`${factor.name} z`}
                      onChange={(event) => onZ(factor.id, Number(event.target.value))}
                    />
                  </label>
                );
              })}
            </div>
          )}
          {view.templateId === "vcgc-backend" && (
            <button type="button" onClick={onPulse} className="inline-flex h-11 items-center gap-2 border border-line px-3 text-sm">
              <Unplug className="size-4" aria-hidden="true" />
              推進後端批次
            </button>
          )}
          {view.templateId === "foreign-candidate" && (
            <p className="text-sm text-mute">外來卡沒有可調參數。圖只用已映射的數字。</p>
          )}
        </section>
        <section className="border-t border-line p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono text-xs tracking-widest text-mute">缺口與未映射</h3>
          </div>
          <ul className="mt-3 flex flex-col gap-2">
            {view.gaps.map((gap) => (
              <li key={gap.text} className="flex items-start gap-2 text-sm">
                <LampTag lamp={gap.level === "YELLOW" ? "YELLOW" : "GRAY"} />
                <span>{gap.text}</span>
              </li>
            ))}
            {view.gaps.length === 0 && <li className="text-sm text-mute">槽位齊。</li>}
          </ul>
          {view.unmapped.length > 0 && (
            <ul className="mt-3 border border-line">
              {view.unmapped.map((item) => (
                <li key={item.key} className="border-b border-soft px-3 py-2 last:border-b-0">
                  <p className="font-mono text-xs text-up">{item.key}</p>
                  <p className="text-sm text-ink-2">{item.preview}</p>
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-4 flex flex-col gap-2">
            {view.notes.map((note) => (
              <li key={note.id} className="flex items-start justify-between gap-3 text-sm">
                <span className="text-mute">{note.label}</span>
                <span className="text-right text-ink-2">
                  {note.lamp && <LampTag lamp={note.lamp} />} {note.value}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      )}

      {view.templateId !== "spec-desk" && view.templateId !== "tw-desk" && view.templateId !== "hub" && view.templateId !== "systems" && (
        <>
          <div className="border-t border-line px-4 py-3">
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-mono text-xs text-mute">篩選矩陣</span>
              <input
                value={query}
                onChange={(event) => onQuery(event.target.value)}
                placeholder="欄位或燈號"
                className="h-11 min-w-0 flex-1 border border-line bg-paper px-3"
              />
            </label>
          </div>
          {view.panels.map((panel) => (
            <PanelBlock key={panel.id} panel={panel} query={query} onLamp={view.templateId === "vcgc-backend" ? onLamp : undefined} />
          ))}
        </>
      )}
    </article>
  );
}

function PanelBlock({ panel, query, onLamp }: { panel: Panel; query: string; onLamp?: (id: string) => void }) {
  if (panel.kind === "meters") {
    return (
      <section className="border-t border-line px-3 py-2">
        <h3 className="font-mono text-eb tracking-widest text-mute">{panel.title}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {panel.meters?.map((meter) => (
            <li key={meter.id}>
              <div className="flex justify-between text-sm">
                <span>{meter.label}</span>
                <span className={`font-mono ${TONE[meter.tone] ?? ""}`}>{meter.value}</span>
              </div>
              <div className="mt-1 h-2 bg-soft">
                <div className="h-2" style={{ width: `${meter.pct}%`, background: meterColor(meter.tone) }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  const columns = panel.columns ?? [];
  const needle = query.trim().toLowerCase();
  const rows = (panel.rows ?? []).filter((row) => {
    if (!needle) return true;
    return JSON.stringify(row).toLowerCase().includes(needle);
  });
  return (
    <section className="border-t border-line">
      <h3 className="px-3 pt-2 font-mono text-eb tracking-widest text-mute">{panel.title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <thead>
            <tr className="text-left font-mono text-xs text-mute">
              {columns.map((column) => (
                <th key={column.key} className={`px-3 py-1.5 font-medium ${column.align === "right" ? "text-right" : ""}`}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.id} className={index % 2 ? "bg-paper-2" : "bg-paper"}>
                {columns.map((column) => (
                  <td key={column.key} className={`px-3 py-1.5 ${column.align === "right" ? "text-right font-mono" : ""} ${row.tone && column.key === "contrib" ? TONE[row.tone] : ""}`}>
                    {column.key === "lamp" && row.lamp ? (
                      onLamp ? (
                        <button type="button" onClick={() => onLamp(row.id)} className="h-11" aria-label={`循環 ${row.cells.name ?? row.id}`}>
                          <LampTag lamp={row.lamp} />
                        </button>
                      ) : (
                        <LampTag lamp={row.lamp} />
                      )
                    ) : (
                      row.cells[column.key]
                    )}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td className="px-4 py-4 text-mute" colSpan={Math.max(columns.length, 1)}>
                  沒有符合的列。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function meterColor(tone: Tone): string {
  const map: Partial<Record<Tone, string>> = {
    up: "var(--color-up)",
    down: "var(--color-down)",
    amber: "var(--color-amber)",
    rose: "var(--color-rose)",
    blue: "var(--color-blue)",
    teal: "var(--color-teal)",
    red: "var(--color-red)",
    green: "var(--color-green)",
  };
  return map[tone] ?? "var(--color-mute-2)";
}
