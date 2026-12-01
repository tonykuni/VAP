import { CHART_SPEC, CL_CARDS, COV_ROWS, SPEC_PALS, TW_PANELS, VAP_CHARTS, VAP_GROUPS, VAP_PALS } from "@/lib/via/registry";
import { companyDesk } from "@/lib/via/company";
import { seriesFor, type Period } from "@/lib/via/stock";

export const LOCK_ID = "VIA.VisualLock.v0100";
export const LOCK_SOURCE = "USD · FX · RATES 研究頁";

export const LOCKED_VARS = [
  "--color-bg",
  "--color-bg-2",
  "--color-paper",
  "--color-paper-2",
  "--color-ink",
  "--color-ink-2",
  "--color-mute",
  "--color-mute-2",
  "--color-line",
  "--color-soft",
  "--color-blue",
  "--color-teal",
  "--color-up",
  "--color-down",
  "--color-amber",
  "--color-violet",
  "--color-rose",
  "--color-green",
  "--color-red",
  "--color-accent",
] as const;

export const LOCK_SWATCHES: { name: string; role: string; hex: string }[] = [
  { name: "紙", role: "bg", hex: "#f5f4f0" },
  { name: "紙白", role: "paper", hex: "#ffffff" },
  { name: "墨", role: "ink", hex: "#1e1d1a" },
  { name: "藍", role: "blue", hex: "#4c78a8" },
  { name: "推升", role: "up", hex: "#c96b5a" },
  { name: "壓低", role: "down", hex: "#5a9e6f" },
  { name: "琥珀", role: "amber", hex: "#c4943a" },
  { name: "青", role: "teal", hex: "#439a9a" },
];

export type Lamp = "GREEN" | "YELLOW" | "RED" | "GRAY";
export type Tone = "up" | "down" | "amber" | "blue" | "teal" | "red" | "mute" | "ink" | "green" | "rose";
export type TemplateId = "tw-desk" | "spec-desk" | "usd-fx-rates" | "vcgc-backend" | "foreign-candidate" | "hub" | "systems";
export type SyncStatus = "COMMIT" | "NOOP" | "CONFLICT";

export type Kpi = { id: string; label: string; value: string; hint: string; tone: Tone };

export function formatFigure(raw: string): string {
  const match = raw.match(/^([+-]?)(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d+))?(%?)$/);
  if (!match) return raw;
  const whole = Number(match[2].replace(/,/g, "")).toLocaleString("zh-Hant");
  if (match[3] == null) return `${match[1]}${whole}${match[4] ?? ""}`;
  return `${match[1]}${whole}.${match[3].slice(0, 2).padEnd(2, "0")}${match[4] ?? ""}`;
}
export type Point = { label: string; value: number };
export type Series = { id: string; name: string; points: Point[] };
export type Column = { key: string; label: string; align?: "left" | "right" };
export type MatrixRow = { id: string; cells: Record<string, string>; tone?: Tone; lamp?: Lamp };
export type Panel = {
  id: string;
  title: string;
  kind: "matrix" | "meters";
  columns?: Column[];
  rows?: MatrixRow[];
  meters?: { id: string; label: string; value: string; pct: number; tone: Tone; note: string }[];
};
export type Note = { id: string; label: string; value: string; lamp?: Lamp };
export type Gap = { level: "YELLOW" | "GRAY"; text: string };

export type View = {
  templateId: string;
  title: string;
  subtitle: string;
  source: string;
  kpis: Kpi[];
  series: Series[];
  panels: Panel[];
  notes: Note[];
  gaps: Gap[];
  unmapped: { key: string; preview: string }[];
  stripped: { key: string; value: string }[];
};

export type Binding = {
  templateId: TemplateId;
  revision: number;
  expectedRevision: number;
  fingerprint: string;
  docked: boolean;
};

export type JournalEntry = {
  id: string;
  at: string;
  templateId: string;
  status: SyncStatus;
  revision: number;
  fingerprint: string;
  note: string;
};

export type VapPrefs = {
  visualLock: boolean;
  palette: string;
  lineWidth: number;
  fillOpacity: number;
  lineOpacity: number;
  frame: boolean;
  grid: boolean;
  selected: string[];
};

export type StockPrefs = {
  symbol: string;
  period: Period;
  hidden: string[];
  order: string[];
  inst: "single" | "cum";
};

export type EngineParams = {
  kappa: number;
  tier: "all" | "T1" | "T4";
  cat: "all" | "指數 benchmark" | "美股主題ETF" | "台股主題族群" | "GICS 產業";
  revenue: "year" | "quarter" | "month";
};

export type Overlay = {
  fxZ: Record<string, number>;
  lamps: Record<string, Lamp>;
  pulse: number;
  vap: VapPrefs;
  stock: StockPrefs;
  engine: EngineParams;
};

export const FACTORS: { id: string; name: string; en: string; weight: number; beta: number; z: number }[] = [
  { id: "rate", name: "利差 美−G6", en: "rate diff", weight: 28, beta: 3.4, z: 0.9 },
  { id: "growth", name: "相對成長", en: "growth gap", weight: 18, beta: 2.2, z: 0.7 },
  { id: "inflation", name: "通膨差", en: "inflation gap", weight: 12, beta: 1.4, z: 0.3 },
  { id: "ca", name: "經常帳/GDP", en: "current acct", weight: 14, beta: 1.8, z: 0.5 },
  { id: "fiscal", name: "財政赤字/GDP", en: "fiscal deficit", weight: 12, beta: -1.6, z: 0.8 },
  { id: "risk", name: "避險情緒", en: "risk/VIX", weight: 10, beta: 1.2, z: -0.4 },
  { id: "oil", name: "原油(反向)", en: "oil inverse", weight: 6, beta: -0.8, z: 0.5 },
];

export const SERVICES: { id: string; name: string; owner: string; lamp: Lamp; detail: string }[] = [
  { id: "token", name: "token 閘", owner: "主控台", lamp: "GREEN", detail: "啟用 6/6 · 鎖版在冊" },
  { id: "handoff", name: "交接閘", owner: "VCGC", lamp: "RED", detail: "待辦未清 · 退役帳未改記" },
  { id: "sdd", name: "SDD", owner: "驗證器", lamp: "YELLOW", detail: "需求未全落地 · 鎖未重驗" },
  { id: "numbering", name: "編號", owner: "編號冊", lamp: "YELLOW", detail: "冊內不一致 · 指紋待重編" },
  { id: "bridge", name: "PS 加速橋", owner: "入口", lamp: "RED", detail: "兩支舊入口缺橋" },
  { id: "registry", name: "工具冊", owner: "功能卡", lamp: "YELLOW", detail: "syscat 未進卡" },
];

const KNOWN = new Set([
  "templateId",
  "title",
  "subtitle",
  "source",
  "kpis",
  "headline_metrics",
  "metrics",
  "cards",
  "series",
  "factors",
  "paths",
  "seriesPolicy",
  "panels",
  "blocks",
  "matrix",
  "table",
  "notes",
  "rails",
  "status",
  "theme",
  "visualOverrides",
  "tokens",
]);

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalize(obj[key])}`)
    .join(",")}}`;
}

export function fingerprint(value: unknown): string {
  const text = canonicalize(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function preview(value: unknown): string {
  const text = typeof value === "string" ? value : canonicalize(value);
  return text.length > 72 ? `${text.slice(0, 72)}…` : text;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pick<T>(doc: Record<string, unknown>, keys: string[]): T | undefined {
  for (const key of keys) {
    if (key in doc) return doc[key] as T;
  }
  return undefined;
}

function lampOf(count: { green: number; yellow: number; red: number }): Lamp {
  if (count.red > 0) return "RED";
  if (count.yellow > 0) return "YELLOW";
  if (count.green > 0) return "GREEN";
  return "GRAY";
}

export function fxModel(z: Record<string, number>) {
  const rows = FACTORS.map((factor) => {
    const used = z[factor.id] ?? factor.z;
    const contrib = +((factor.beta * used).toFixed(2));
    return { ...factor, z: used, contrib };
  });
  const sum = +rows.reduce((acc, row) => acc + row.contrib, 0).toFixed(2);
  const model = +(100 + sum).toFixed(2);
  const actual = 103.42;
  const gap = +(actual - model).toFixed(2);
  const gapPct = +((gap / model) * 100).toFixed(1);
  const verdict = Math.abs(gapPct) < 1 ? "接近公允" : gap > 0 ? "略貴" : "略便宜";
  return { rows, model, actual, gap, gapPct, verdict, r2: "0.78" };
}

export function buildRaw(id: TemplateId, overlay: Overlay): Record<string, unknown> {
  if (id === "tw-desk") return buildTw(overlay);
  if (id === "spec-desk") return buildSpec(overlay);
  if (id === "usd-fx-rates") return buildFx(overlay);
  if (id === "vcgc-backend") return buildBackend(overlay);
  if (id === "hub") return buildHub(overlay);
  if (id === "systems") return buildSystems();
  return buildForeign();
}

function buildFx(overlay: Overlay): Record<string, unknown> {
  const model = fxModel(overlay.fxZ);
  const tone: Tone = model.verdict === "接近公允" ? "mute" : model.gap > 0 ? "up" : "down";
  return {
    templateId: "usd-fx-rates",
    title: "USD · FX · RATES",
    subtitle: "多因子公允值 · 桌面快照",
    source: "目前模板",
    kpis: [
      { id: "model", label: "模型", value: model.model.toFixed(2), hint: "基準 100", tone: "blue" },
      { id: "actual", label: "實際 DXY", value: model.actual.toFixed(2), hint: "快照", tone: "ink" },
      {
        id: "gap",
        label: "缺口",
        value: `${model.gap > 0 ? "+" : ""}${model.gap.toFixed(2)}`,
        hint: `${model.gapPct > 0 ? "+" : ""}${model.gapPct}%`,
        tone,
      },
      { id: "r2", label: "R²", value: model.r2, hint: "桌面係數", tone: "mute" },
      { id: "verdict", label: "判讀", value: model.verdict, hint: "非交易訊號", tone },
    ],
    series: [
      {
        id: "contrib",
        name: "因子貢獻",
        points: model.rows.map((row) => ({ label: row.en, value: row.contrib })),
      },
    ],
    seriesPolicy: "required",
    panels: [
      {
        id: "factors",
        title: "因子",
        kind: "matrix",
        columns: [
          { key: "name", label: "因子" },
          { key: "en", label: "EN" },
          { key: "weight", label: "權重", align: "right" },
          { key: "beta", label: "β", align: "right" },
          { key: "z", label: "z", align: "right" },
          { key: "contrib", label: "貢獻", align: "right" },
        ],
        rows: model.rows.map((row) => ({
          id: row.id,
          tone: row.contrib >= 0 ? "up" : "down",
          cells: {
            name: row.name,
            en: row.en,
            weight: `${row.weight}%`,
            beta: `${row.beta > 0 ? "+" : ""}${row.beta.toFixed(1)}`,
            z: `${row.z > 0 ? "+" : ""}${row.z.toFixed(1)}`,
            contrib: `${row.contrib > 0 ? "+" : ""}${row.contrib.toFixed(2)}`,
          },
        })),
      },
      {
        id: "ratings",
        title: "主權評等",
        kind: "matrix",
        columns: [
          { key: "agency", label: "機構" },
          { key: "grade", label: "等級" },
          { key: "outlook", label: "展望" },
          { key: "note", label: "註" },
        ],
        rows: [
          { id: "mdy", lamp: "YELLOW" as Lamp, cells: { agency: "Moody’s", grade: "Aaa", outlook: "負向", note: "2023 展望轉負向" } },
          { id: "sp", lamp: "YELLOW" as Lamp, cells: { agency: "S&P", grade: "AA+", outlook: "穩定", note: "2011 降評至 AA+" } },
          { id: "fitch", lamp: "YELLOW" as Lamp, cells: { agency: "Fitch", grade: "AA+", outlook: "穩定", note: "2023/8 降評至 AA+" } },
        ],
      },
      {
        id: "fiscal",
        title: "財政刻度",
        kind: "meters",
        meters: [
          { id: "rev", label: "總收入", value: "+$4,920B", pct: 70, tone: "down", note: "快照刻度" },
          { id: "out", label: "總支出", value: "−$6,750B", pct: 100, tone: "up", note: "快照刻度" },
          { id: "int", label: "其中淨利息", value: "−$1,180B", pct: 17, tone: "rose", note: "利息負擔" },
          { id: "def", label: "財政赤字", value: "−$1,830B", pct: 27, tone: "amber", note: "收支差" },
        ],
      },
      {
        id: "roll",
        title: "到期再融資",
        kind: "matrix",
        columns: [
          { key: "tenor", label: "期限" },
          { key: "stock", label: "存量", align: "right" },
          { key: "old", label: "舊票息", align: "right" },
          { key: "next", label: "新票息", align: "right" },
          { key: "add", label: "利差增加", align: "right" },
          { key: "stress", label: "壓力" },
        ],
        rows: [
          ["bill", "T-Bills <1Y", "$6.8T", "4.9%", "5.30%", "+0.40pp", "高", "RED"],
          ["note", "Notes 2–10Y", "$3.2T", "1.8%", "4.45%", "+2.65pp", "高", "RED"],
          ["bond", "Bonds >10Y", "$0.9T", "2.6%", "4.62%", "+2.02pp", "中", "YELLOW"],
          ["tips", "TIPS", "$0.4T", "0.7%", "2.10%", "+1.40pp", "低", "GREEN"],
        ].map((row) => ({
          id: row[0] as string,
          lamp: row[7] as Lamp,
          cells: {
            tenor: row[1] as string,
            stock: row[2] as string,
            old: row[3] as string,
            next: row[4] as string,
            add: row[5] as string,
            stress: row[6] as string,
          },
        })),
      },
      {
        id: "issue",
        title: "發行淨額",
        kind: "matrix",
        columns: [
          { key: "month", label: "月" },
          { key: "mat", label: "到期", align: "right" },
          { key: "iss", label: "發行", align: "right" },
          { key: "net", label: "淨額", align: "right" },
          { key: "stress", label: "壓力" },
        ],
        rows: [
          ["2026-07", "742", "905", "+163", "高", "RED"],
          ["2026-08", "688", "820", "+132", "高", "RED"],
          ["2026-09", "910", "1,040", "+130", "高", "RED"],
          ["2026-10", "654", "760", "+106", "中", "YELLOW"],
          ["2026-11", "720", "848", "+128", "高", "RED"],
          ["2026-12", "835", "930", "+95", "中", "YELLOW"],
        ].map((row) => ({
          id: row[0] as string,
          lamp: row[5] as Lamp,
          cells: { month: row[0] as string, mat: row[1] as string, iss: row[2] as string, net: row[3] as string, stress: row[4] as string },
        })),
      },
    ],
    notes: [
      { id: "src", label: "來源", value: "研究頁快照 · 非即時報價" },
      { id: "lock", label: "視覺", value: `${LOCK_ID} · 不接受模板改色` },
      { id: "use", label: "用途", value: "槽位示範 · 不構成投資建議" },
    ],
  };
}

function buildBackend(overlay: Overlay): Record<string, unknown> {
  const rows = SERVICES.map((service) => ({
    ...service,
    lamp: overlay.lamps[service.id] ?? service.lamp,
  }));
  const count = {
    green: rows.filter((row) => row.lamp === "GREEN").length,
    yellow: rows.filter((row) => row.lamp === "YELLOW").length,
    red: rows.filter((row) => row.lamp === "RED").length,
    gray: rows.filter((row) => row.lamp === "GRAY").length,
  };
  return {
    templateId: "vcgc-backend",
    title: "後端系統",
    subtitle: "VCGC 燈號夾具 · 非主機實跑",
    source: "後端",
    kpis: [
      { id: "green", label: "綠", value: String(count.green), hint: "通過", tone: "green" },
      { id: "yellow", label: "黃", value: String(count.yellow), hint: "未完成", tone: "amber" },
      { id: "red", label: "紅", value: String(count.red), hint: "阻擋", tone: "red" },
      { id: "roll", label: "總燈", value: lampOf(count), hint: `批次 ${overlay.pulse}`, tone: "ink" },
    ],
    series: [],
    seriesPolicy: "none",
    panels: [
      {
        id: "services",
        title: "服務燈",
        kind: "matrix",
        columns: [
          { key: "lamp", label: "燈" },
          { key: "name", label: "服務" },
          { key: "owner", label: "歸屬" },
          { key: "detail", label: "狀態" },
        ],
        rows: rows.map((row) => ({
          id: row.id,
          lamp: row.lamp,
          cells: { lamp: row.lamp, name: row.name, owner: row.owner, detail: row.detail },
        })),
      },
    ],
    notes: [
      { id: "scope", label: "邊界", value: "容器夾具。收尾燈不因本頁轉綠。", lamp: "YELLOW" },
      { id: "pulse", label: "批次", value: String(overlay.pulse), lamp: "GRAY" },
      { id: "rule", label: "重放", value: "內容不變則版號不增加", lamp: "GREEN" },
    ],
  };
}

function buildForeign(): Record<string, unknown> {
  return {
    templateId: "foreign-candidate",
    title: "外來研究卡",
    subtitle: "欄位異名 · 自帶配色",
    source: "候選",
    headline_metrics: [
      { id: "px", label: "報價", value: "103.42", hint: "別名 metrics", tone: "ink" },
      { id: "bias", label: "偏離", value: "−0.34", hint: "尚未對槽", tone: "down" },
    ],
    table: {
      title: "異名表",
      columns: [
        { key: "k", label: "鍵" },
        { key: "v", label: "值" },
      ],
      rows: [
        { id: "a", cells: { k: "headline_metrics", v: "對到 KPI" } },
        { id: "b", cells: { k: "table", v: "對到矩陣" } },
        { id: "c", cells: { k: "theme", v: "配色拒絕" } },
      ],
    },
    theme: {
      "--color-ink": "#6d28d9",
      "--color-bg": "#111111",
      "--color-blue": "#22d3ee",
    },
    orphan_blurb: "此欄沒有槽位，必須出現在未映射，不能丟掉。",
    vendor_rank: 4,
  };
}

function readPanels(doc: Record<string, unknown>): Panel[] {
  const direct = pick<Panel[]>(doc, ["panels", "blocks"]);
  if (Array.isArray(direct)) return direct;
  const matrix = pick<{ title?: string; columns?: Column[]; rows?: MatrixRow[] }>(doc, ["matrix", "table"]);
  if (matrix && Array.isArray(matrix.rows)) {
    return [
      {
        id: "table",
        title: matrix.title || "矩陣",
        kind: "matrix",
        columns: matrix.columns,
        rows: matrix.rows,
      },
    ];
  }
  return [];
}

export function adapt(doc: Record<string, unknown>): View {
  const theme = pick<Record<string, unknown>>(doc, ["theme", "visualOverrides", "tokens"]) ?? {};
  const stripped = Object.entries(theme)
    .filter(([key]) => LOCKED_VARS.includes(key as (typeof LOCKED_VARS)[number]) || key.startsWith("--color"))
    .map(([key, value]) => ({ key, value: String(value) }));

  const kpis = pick<Kpi[]>(doc, ["kpis", "headline_metrics", "metrics", "cards"]) ?? [];
  const series = pick<Series[]>(doc, ["series", "factors", "paths"]) ?? [];
  const panels = readPanels(doc);
  const notes = pick<Note[]>(doc, ["notes", "rails", "status"]) ?? [];
  const gaps: Gap[] = [];
  if (!Array.isArray(kpis) || kpis.length === 0) gaps.push({ level: "YELLOW", text: "缺 KPI 槽。沒有用空值填成通過。" });
  if (panels.length === 0) gaps.push({ level: "YELLOW", text: "缺矩陣槽。table / panels / matrix 都沒有。" });
  if (doc.seriesPolicy === "none") gaps.push({ level: "GRAY", text: "此模板聲明無序列。圖位置灰，不是失敗。" });
  else if (!Array.isArray(series) || series.length === 0 || series.every((item) => item.points.length === 0)) {
    gaps.push({ level: "YELLOW", text: "缺序列。圖不畫假線。" });
  }

  const unmapped = Object.keys(doc)
    .filter((key) => !KNOWN.has(key))
    .map((key) => ({ key, preview: preview(doc[key]) }));

  return {
    templateId: String(doc.templateId ?? "unknown"),
    title: String(doc.title ?? "未命名模板"),
    subtitle: String(doc.subtitle ?? ""),
    source: String(doc.source ?? "未標來源"),
    kpis: Array.isArray(kpis) ? kpis : [],
    series: Array.isArray(series) ? series : [],
    panels,
    notes: Array.isArray(notes) ? notes : [],
    gaps,
    unmapped,
    stripped,
  };
}

export function viewFingerprint(view: View): string {
  return fingerprint({
    templateId: view.templateId,
    title: view.title,
    kpis: view.kpis,
    series: view.series,
    panels: view.panels,
    notes: view.notes,
    gaps: view.gaps,
    unmapped: view.unmapped,
    stripped: view.stripped.map((item) => item.key),
  });
}

export function syncTemplate(binding: Binding | undefined, view: View, forceConflict: boolean): {
  binding: Binding;
  status: SyncStatus;
  note: string;
  changed: boolean;
} {
  const id = view.templateId as TemplateId;
  const fp = viewFingerprint(view);
  const current: Binding = binding ?? {
    templateId: id,
    revision: 0,
    expectedRevision: 0,
    fingerprint: "",
    docked: false,
  };
  const expected = forceConflict ? Math.max(0, current.revision - 1) : current.expectedRevision;
  const drift = view.stripped.length ? `配色覆寫 ${view.stripped.length} 條已剝離。` : "";
  if (current.docked && expected !== current.revision) {
    return {
      binding: { ...current, expectedRevision: expected },
      status: "CONFLICT",
      note: `前置版 ${expected} ≠ 現版 ${current.revision}。未寫入。${drift}`,
      changed: expected !== current.expectedRevision,
    };
  }
  if (current.docked && current.fingerprint === fp) {
    return {
      binding: current,
      status: "NOOP",
      note: `零變更。版 ${current.revision} 不增加。${drift}`,
      changed: false,
    };
  }
  const revision = current.revision + 1;
  return {
    binding: {
      templateId: id,
      revision,
      expectedRevision: revision,
      fingerprint: fp,
      docked: true,
    },
    status: "COMMIT",
    note: `寫入版 ${revision}。${drift || "槽位已對接。"}`,
    changed: true,
  };
}

export function initialBindings(overlay: Overlay): Record<TemplateId, Binding | undefined> {
  const ids: TemplateId[] = ["hub", "tw-desk", "spec-desk", "usd-fx-rates", "vcgc-backend", "systems"];
  const out: Record<TemplateId, Binding | undefined> = {
    hub: undefined,
    "tw-desk": undefined,
    "spec-desk": undefined,
    "usd-fx-rates": undefined,
    "vcgc-backend": undefined,
    "foreign-candidate": undefined,
    systems: undefined,
  };
  for (const id of ids) {
    const view = adapt(buildRaw(id, overlay));
    out[id] = syncTemplate(undefined, view, false).binding;
  }
  return out;
}

export function initialJournal(overlay: Overlay): JournalEntry[] {
  return (["hub", "tw-desk", "spec-desk", "usd-fx-rates", "vcgc-backend", "systems"] as TemplateId[]).map((id, index) => {
    const view = adapt(buildRaw(id, overlay));
    const binding = syncTemplate(undefined, view, false).binding;
    return {
      id: `j-${index + 1}`,
      at: "開機",
      templateId: id,
      status: "COMMIT" as const,
      revision: binding.revision,
      fingerprint: binding.fingerprint,
      note: "開機對接。內容指紋納入槽位，不含被剝離的顏色。",
    };
  });
}

export function lockDocument() {
  return {
    id: LOCK_ID,
    source: LOCK_SOURCE,
    rule: "模板不得改視覺值。同步只提交槽位。相同指紋第二次套用為 NOOP。",
    vars: LOCKED_VARS,
    swatches: LOCK_SWATCHES,
  };
}

export const CATALOG: { id: TemplateId; name: string; blurb: string }[] = [
  { id: "hub", name: "整合台", blurb: "工作流 · ETF · 資金流 · v0194" },
  { id: "systems", name: "VAP 系統", blurb: "繪圖 · 模板 · VCGC 啟動" },
  { id: "tw-desk", name: "個股分析工作台", blurb: "技術 · 基本 · 共識 · 籌碼 · 驗證" },
  { id: "spec-desk", name: "規格圖表矩陣", blurb: "10 型 · CL-12 · VAP-28 · 14 層" },
  { id: "usd-fx-rates", name: "USD · FX · RATES", blurb: "目前模板" },
  { id: "vcgc-backend", name: "後端系統", blurb: "燈號與契約" },
  { id: "foreign-candidate", name: "外來模板", blurb: "異名欄位 · 非法配色" },
];

export const DEFAULT_OVERLAY: Overlay = {
  fxZ: {},
  lamps: {},
  pulse: 1,
  vap: {
    visualLock: true,
    palette: "via",
    lineWidth: 1,
    fillOpacity: 0.4,
    lineOpacity: 0.9,
    frame: true,
    grid: true,
    selected: VAP_CHARTS.map((chart) => chart.id),
  },
  stock: {
    symbol: "2330",
    period: "120D",
    hidden: [],
    order: TW_PANELS.map((panel) => panel.id),
    inst: "single",
  },
  engine: {
    kappa: 1,
    tier: "all",
    cat: "all",
    revenue: "month",
  },
};

function buildSystems(): Record<string, unknown> {
  return {
    templateId: "systems",
    title: "VAP",
    subtitle: "繪圖 · 視覺鎖定 · 模板。引擎只有 SYNCHRONIZER。",
    source: "github.com/tonykuni/movies-dataset",
    kpis: [
      { id: "vap", label: "本台", value: "VAP", hint: "VeritasAutoPlot", tone: "ink" },
      { id: "gate", label: "完整系統", value: "54/54", hint: "VIA_HTML_UI E2E", tone: "down" },
      { id: "mcp", label: "MCP 上限", value: "5", hint: "via-vcgc mcp", tone: "blue" },
      { id: "vdf", label: "VDF 表", value: "6", hint: "OutputHeaders r34", tone: "teal" },
      { id: "share", label: "分享頁", value: "503", hint: "ChatGPT 這次沒讀到", tone: "amber" },
    ],
    series: [],
    panels: [],
    notes: [{ id: "src", label: "來源", value: "VIA_HTML_UI · VIA_MCP_Engine v0102 · movies_genres_summary.csv" }],
  };
}

function buildHub(overlay: Overlay): Record<string, unknown> {
  const engine = overlay.engine;
  return {
    templateId: "hub",
    title: "整合台",
    subtitle: "工作流 · 指數 ETF · 主動 ETF · 資金流 · VCGC v0194",
    source: "整合",
    kpis: [
      { id: "nodes", label: "工作流節點", value: "5", hint: "demo_quant_pipeline", tone: "blue" },
      { id: "etf", label: "主動 ETF", value: "20", hint: "00980A–00999A", tone: "teal" },
      { id: "tier", label: "資金層", value: "6", hint: "T0–T4+", tone: "amber" },
      { id: "vcgc", label: "v0194", value: "吻合", hint: "ZIP SHA 前 12 4f1b0307c01f", tone: "down" },
      { id: "edge", label: "主幹流量", value: "12500", hint: "quotes → features /s", tone: "ink" },
    ],
    series: [],
    panels: [],
    notes: [
      { id: "src", label: "來源", value: "Mermaid · ETF 矩陣 · 資金流 · v0194" },
      { id: "engine", label: "引擎", value: `SYNCHRONIZER · κ ${engine.kappa} · ${engine.tier} · ${engine.cat} · ${engine.revenue}` },
    ],
  };
}

function buildTw(overlay: Overlay): Record<string, unknown> {
  const desk = companyDesk(overlay.stock.symbol, overlay.stock.period);
  const up = desk.px >= desk.prev;
  const tone: Tone = up ? "up" : "down";
  return {
    templateId: "tw-desk",
    title: `${desk.pack.name} · 個股工作台`,
    subtitle: `${desk.pack.code}.TW · ${overlay.stock.period} · 技術 / 基本 / 共識 / 籌碼 / 驗證`,
    source: "個股分析",
    kpis: [
      { id: "px", label: "收盤", value: desk.px.toFixed(2), hint: desk.pack.code, tone },
      {
        id: "chg",
        label: "漲跌",
        value: `${desk.px - desk.prev >= 0 ? "+" : ""}${(desk.px - desk.prev).toFixed(2)}`,
        hint: `${desk.prev ? (((desk.px - desk.prev) / desk.prev) * 100).toFixed(2) : "0"}%`,
        tone,
      },
      { id: "fs", label: "FactSet", value: desk.factset.toFixed(0), hint: `n=${desk.fsN}`, tone: "blue" },
      { id: "yf", label: "YFinance", value: desk.yfinance.toFixed(0), hint: `n=${desk.yfN}`, tone: "teal" },
      { id: "match", label: "來源", value: desk.match, hint: `差 ${desk.gapPct.toFixed(2)}%`, tone: desk.match === "MATCH" ? "down" : "amber" },
    ],
    series: [
      {
        id: "peers",
        name: "族群基準化",
        points: desk.peers.map((peer) => ({ label: peer.name, value: +peer.norm.toFixed(2) })),
      },
    ],
    panels: [
      {
        id: "consensus",
        title: "共識",
        kind: "matrix",
        columns: [
          { key: "year", label: "年" },
          { key: "mid", label: "EPS", align: "right" },
          { key: "pe", label: "P/E", align: "right" },
        ],
        rows: desk.years.map((row) => ({
          id: String(row.year),
          cells: { year: String(row.year), mid: row.mid.toFixed(2), pe: row.pe.toFixed(2) },
        })),
      },
      {
        id: "chips",
        title: "籌碼",
        kind: "matrix",
        columns: [
          { key: "label", label: "分類" },
          { key: "d1", label: "當日", align: "right" },
          { key: "d20", label: "20日", align: "right" },
        ],
        rows: desk.chips.map((row) => ({
          id: row.id,
          cells: { label: row.label, d1: Math.round(row.d1).toString(), d20: Math.round(row.d20).toString() },
        })),
      },
    ],
    notes: [
      { id: "window", label: "期間", value: overlay.stock.period },
      { id: "ratings", label: "評級", value: `${desk.ratings.buy}/${desk.ratings.outperform}/${desk.ratings.hold}/${desk.ratings.sell}` },
      { id: "risk", label: "停損", value: desk.stop == null ? "—" : desk.stop.toFixed(2) },
    ],
  };
}

function buildSpec(overlay: Overlay): Record<string, unknown> {
  const selected = VAP_CHARTS.filter((chart) => overlay.vap.selected.includes(chart.id));
  const visible = overlay.stock.order.filter((id) => !overlay.stock.hidden.includes(id)).length;
  const pack = seriesFor(overlay.stock.symbol, overlay.stock.period);
  const vap = overlay.vap;
  return {
    templateId: "spec-desk",
    title: "規格 × 圖庫 × 矩陣",
    subtitle: "圖型 · 配色 · 引擎 · 總經 · 圖庫卡 · VAP · 台股共振",
    source: "規格台",
    kpis: [
      { id: "types", label: "圖類型", value: String(CHART_SPEC.length), hint: "軸模式 3", tone: "blue" },
      { id: "pals", label: "配色", value: String(SPEC_PALS.length), hint: `操作 ${VAP_PALS.length}`, tone: "violet" },
      { id: "vap", label: "VAP 入庫", value: String(selected.length), hint: `/ ${VAP_CHARTS.length}`, tone: "amber" },
      { id: "cl", label: "圖庫卡", value: String(CL_CARDS.length), hint: `${COV_ROWS.length} 頁覆蓋`, tone: "teal" },
      {
        id: "px",
        label: pack.name,
        value: pack.last.toFixed(2),
        hint: `${pack.code} · ${overlay.stock.period} · ${overlay.stock.inst === "cum" ? "累積" : "單日"} · 層 ${visible}`,
        tone: pack.chg >= 0 ? "up" : "down",
      },
    ],
    series: [
      {
        id: "groups",
        name: "入庫分組",
        points: VAP_GROUPS.map((group) => ({
          label: group.title,
          value: group.charts.filter((chart) => overlay.vap.selected.includes(chart.id)).length,
        })),
      },
    ],
    panels: [
      {
        id: "chart-spec",
        title: "圖類型",
        kind: "matrix",
        columns: [
          { key: "type", label: "圖類型" },
          { key: "axis", label: "軸" },
          { key: "gap", label: "間隙" },
          { key: "border", label: "框" },
          { key: "use", label: "用途" },
          { key: "engine", label: "引擎" },
        ],
        rows: CHART_SPEC.map((row, index) => ({ id: `c${index}`, cells: { ...row } })),
      },
      {
        id: "layers",
        title: "共振層",
        kind: "matrix",
        columns: [
          { key: "name", label: "層" },
          { key: "state", label: "狀態" },
        ],
        rows: overlay.stock.order.map((id) => {
          const panel = TW_PANELS.find((item) => item.id === id);
          return { id, cells: { name: panel?.name ?? id, state: overlay.stock.hidden.includes(id) ? "收合" : "顯示" } };
        }),
      },
      {
        id: "selected",
        title: "入庫",
        kind: "matrix",
        columns: [
          { key: "code", label: "代碼" },
          { key: "title", label: "圖" },
        ],
        rows: selected.map((chart) => ({ id: chart.id, cells: { code: chart.code, title: chart.title } })),
      },
    ],
    notes: [
      { id: "lock", label: "視覺", value: "VIA 鎖定。模板改色剝離。" },
      { id: "axis", label: "軸", value: "4 間隔 5 刻度 · 2 / 2.5 / 5 / 10" },
      { id: "tw", label: "台股", value: "紅漲綠跌 · 調整後價 · 量不遞補" },
      {
        id: "prefs",
        label: "圖庫預設",
        value: `${vap.visualLock ? "鎖定" : "解鎖"} ${vap.palette} · 線 ${vap.lineWidth} · 填 ${vap.fillOpacity} · 線透 ${vap.lineOpacity} · 框 ${vap.frame ? "有" : "無"} · 格 ${vap.grid ? "有" : "無"}`,
      },
    ],
  };
}
