/** Chart spec, library cards, VAP registry, macro tree. Source of the locked templates. */

export type AxisMode = { title: string; en: string; tone: "blue" | "violet" | "teal"; rules: string[] };

export const AXIS_MODES: AxisMode[] = [
  {
    title: "單圖單軸",
    en: "Single Axis",
    tone: "blue",
    rules: ["單一量綱、單一 Y 軸；基準線可為起始日 100", "刻度族 2 / 2.5 / 5 / 10，包住 min/max 並留上緣", "主序列線粗 1，次序列換色；基準用紅虛線"],
  },
  {
    title: "雙軸",
    en: "Dual Axis",
    tone: "violet",
    rules: ["左右量綱不同；左右刻度等間隔，格線對齊", "標題只標左右軸，不換行、不標圖型", "左右序列不同色；同一數據同一色"],
  },
  {
    title: "堆疊 / 組合",
    en: "Stacked / Combo",
    tone: "teal",
    rules: ["堆疊比重走向 100%，長條寬度因子 0.92", "組合＝長條（量）加折線（率）", "框線 0.8、框內透明 0.8、交易日軸無日曆空隙"],
  },
];

export type ChartSpecRow = { type: string; axis: string; gap: string; border: string; use: string; engine: string };

export const CHART_SPEC: ChartSpecRow[] = [
  { type: "折線 Line", axis: "單軸", gap: "—", border: "線寬 1.2 / 0.8", use: "走勢 / 指數", engine: "靜+動" },
  { type: "長條 Bar", axis: "單軸", gap: "0.82", border: "框 0.8 · α0.8", use: "非農 / 零售 / 初領", engine: "靜+動" },
  { type: "堆疊長條 Stacked", axis: "單軸", gap: "0.92", border: "框 0.8 · α0.8", use: "比重 → 100%", engine: "靜+動" },
  { type: "區域 Area", axis: "單軸", gap: "填滿", border: "α0.10–0.40 填色", use: "累積 / 占比", engine: "靜+動" },
  { type: "組合 Combo", axis: "雙軸", gap: "0.82+線", border: "框 0.8", use: "量 + 率 / 指數", engine: "靜+動" },
  { type: "散點 Scatter", axis: "雙軸", gap: "點", border: "α0.7", use: "相關 / 分佈", engine: "靜+動" },
  { type: "熱力 Heatmap", axis: "矩陣", gap: "格", border: "rocket / mako / vlag", use: "相關矩陣", engine: "靜+動" },
  { type: "箱型 Box", axis: "單軸", gap: "0.6", border: "框 0.8", use: "分佈 / 離群", engine: "靜" },
  { type: "蠟燭 Candlestick", axis: "單軸", gap: "0.7", border: "漲紅跌綠", use: "OHLC 價格", engine: "動" },
  { type: "甘特 Gantt", axis: "時間軸", gap: "條", border: "框 0.8", use: "排程 / 里程碑", engine: "靜+動" },
];

export type PaletteSpec = { id: string; name: string; kind: "類別" | "連續" | "發散"; note: string; colors: string[] };

export const SPEC_PALS: PaletteSpec[] = [
  { id: "deep", name: "deep", kind: "類別", note: "預設 · 平衡飽和", colors: ["#4c78a8", "#e45756", "#f58518", "#72b7b2", "#54a24b", "#b279a2"] },
  { id: "set2", name: "Set2", kind: "類別", note: "高辨識", colors: ["#66c2a5", "#fc8d62", "#8da0cb", "#e78ac3", "#a6d854", "#ffd92f"] },
  { id: "tab10", name: "tab10", kind: "類別", note: "經典 10 色", colors: ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b"] },
  { id: "paired", name: "Paired", kind: "類別", note: "淺深配對", colors: ["#a6cee3", "#1f78b4", "#b2df8a", "#33a02c", "#fb9a99", "#e31a1c"] },
  { id: "husl", name: "husl", kind: "類別", note: "等亮度", colors: ["#f77189", "#ce9032", "#77ab31", "#33b07a", "#38a9c5", "#6e9bf4"] },
  { id: "rocket", name: "rocket", kind: "連續", note: "感知均勻", colors: ["#03051a", "#340f3c", "#6b1f6a", "#a33262", "#d2544b", "#f48c3c", "#fdc96b", "#fef0b6"] },
  { id: "mako", name: "mako", kind: "連續", note: "冷色專業", colors: ["#0b0405", "#1e2a4a", "#245f6e", "#2c9178", "#4cbf8e", "#9adab9", "#d5ede7", "#f3faf8"] },
  { id: "blues", name: "Blues", kind: "連續", note: "單色相", colors: ["#f7fbff", "#c6dbef", "#9ecae1", "#6baed6", "#3182bd", "#08519c"] },
  { id: "rdbu", name: "RdBu", kind: "發散", note: "紅藍對比", colors: ["#b2182b", "#ef8a62", "#fddbc7", "#d1e5f0", "#67a9cf", "#2166ac"] },
  { id: "vlag", name: "vlag", kind: "發散", note: "紅升綠降相容", colors: ["#2369bd", "#7d9fc9", "#c4ccd8", "#e6c6c0", "#d2867e", "#a63b3b"] },
  { id: "spectral", name: "Spectral", kind: "發散", note: "多段分級", colors: ["#d53e4f", "#fc8d59", "#fee08b", "#e6f598", "#99d594", "#3288bd"] },
];

export const VAP_PALS: PaletteSpec[] = [
  { id: "via", name: "VIA", kind: "類別", note: "視覺鎖定", colors: ["#c96b5a", "#c4943a", "#5a9e6f", "#439a9a", "#4c78a8", "#7a6daa"] },
  { id: "deep", name: "deep", kind: "類別", note: "Seaborn", colors: ["#4c78a8", "#e45756", "#f58518", "#72b7b2", "#54a24b", "#b279a2"] },
  { id: "set2", name: "Set2", kind: "類別", note: "Seaborn", colors: ["#66c2a5", "#fc8d62", "#8da0cb", "#e78ac3", "#a6d854", "#ffd92f"] },
  { id: "tab10", name: "tab10", kind: "類別", note: "matplotlib", colors: ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b"] },
  { id: "paired", name: "Paired", kind: "類別", note: "配對", colors: ["#a6cee3", "#1f78b4", "#b2df8a", "#33a02c", "#fb9a99", "#e31a1c"] },
  { id: "muted", name: "muted", kind: "類別", note: "低對比", colors: ["#4878d0", "#ee854a", "#6acc64", "#d65f5f", "#956cb4", "#8c613c"] },
  { id: "pastel", name: "pastel", kind: "類別", note: "柔和", colors: ["#a1c9f4", "#ffb482", "#8de5a1", "#ff9f9b", "#d0bbff", "#debb9b"] },
  { id: "cb", name: "colorblind", kind: "類別", note: "色覺", colors: ["#0173b2", "#de8f05", "#029e73", "#d55e00", "#cc78bc", "#ca9161"] },
];

export function paletteColors(id: string): string[] {
  return VAP_PALS.find((item) => item.id === id)?.colors ?? VAP_PALS[0].colors;
}

export const ENGINE_ROWS: { item: string; plotly: string; mpl: string }[] = [
  { item: "互動", plotly: "hover / zoom / pan / legend / 範圍滑桿", mpl: "無互動 · 出版靜態" },
  { item: "輸出", plotly: "HTML / JSON", mpl: "PNG / SVG / PDF · 300dpi" },
  { item: "軸 / 刻度", plotly: "tickformat · rangeslider", mpl: "MaxNLocator · 2/2.5/5/10" },
  { item: "雙軸", plotly: "yaxis2 overlaying=y side=right", mpl: "twinx · 左右刻度對齊" },
  { item: "堆疊", plotly: "barmode=stack / relative", mpl: "bottom 累加 · 100% 正規" },
  { item: "配色", plotly: "colorway = seaborn hex", mpl: "sns.set_palette" },
  { item: "基準線", plotly: "add_hline / add_vline", mpl: "axhline / axvline · 紅虛線" },
  { item: "交易日軸", plotly: "rangebreaks 移除週末", mpl: "reindex · 價前值、量不填" },
  { item: "用途", plotly: "儀表板 / 探索", mpl: "週報 / PDF 鎖定" },
];

export type MacroNode = { title: string; en: string; weight: string; leaves: { key: string; name: string; en: string }[] };

export const MACRO: MacroNode[] = [
  { title: "C · 民間消費", en: "Consumption", weight: "~68% GDP", leaves: [
    { key: "耐久財", name: "汽車 / 家電 / 3C", en: "Durable" },
    { key: "非耐久財", name: "食品 / 能源 / 服飾", en: "Nondurable" },
    { key: "服務", name: "住房 / 醫療 / 金融", en: "Services" },
    { key: "信心", name: "密大信心 / 零售", en: "Sentiment" },
  ]},
  { title: "I · 投資", en: "Investment", weight: "~18% GDP", leaves: [
    { key: "固定投資", name: "設備 / 智財 / 建物", en: "Fixed" },
    { key: "住宅", name: "開工 / 許可 / NAHB", en: "Residential" },
    { key: "存貨", name: "庫存循環", en: "Inventory" },
    { key: "資本支出", name: "AI / 半導體 capex", en: "Capex" },
  ]},
  { title: "G · 政府 · 財政", en: "Government", weight: "~17% GDP", leaves: [
    { key: "層級", name: "聯邦 / 州 / 地方", en: "Layers" },
    { key: "赤字", name: "赤字 / GDP", en: "Deficit" },
    { key: "國債", name: "債 / GDP · 淨利息", en: "Debt" },
    { key: "評等", name: "失 AAA · 期限溢價", en: "Rating" },
  ]},
  { title: "X − M · 淨出口", en: "Net Exports", weight: "逆差", leaves: [
    { key: "貿易", name: "出口 / 進口", en: "Trade" },
    { key: "美元", name: "DXY", en: "USD" },
    { key: "匯率", name: "USD/TWD · EUR · JPY", en: "FX" },
    { key: "資金", name: "回流 / carry", en: "Flows" },
  ]},
  { title: "央行 · FED", en: "Policy", weight: "政策軸", leaves: [
    { key: "利率", name: "Fed Funds · 點陣圖", en: "Policy Rate" },
    { key: "曲線", name: "2Y / 10Y / 3M", en: "Curve" },
    { key: "資產負債", name: "QT / QE", en: "Balance Sheet" },
    { key: "指引", name: "終端利率路徑", en: "Guidance" },
  ]},
  { title: "區域指數", en: "Regions", weight: "6 區", leaves: [
    { key: "US", name: "S&P500 / Nasdaq / Dow", en: "US" },
    { key: "EU", name: "STOXX600 / DAX", en: "EU" },
    { key: "JP", name: "Nikkei / TOPIX", en: "JP" },
    { key: "CN", name: "滬深300 / HSI", en: "CN" },
    { key: "TW", name: "加權 / 櫃買", en: "TW" },
    { key: "EM", name: "MSCI EM", en: "EM" },
  ]},
  { title: "指標類", en: "Classes", weight: "領先/同時/落後", leaves: [
    { key: "領先", name: "PMI / 初領 / 曲線", en: "Leading" },
    { key: "同時", name: "非農 / 工業生產", en: "Coincident" },
    { key: "落後", name: "CPI / 失業率", en: "Lagging" },
    { key: "通膨", name: "Core CPI · PCE · PPI", en: "Inflation" },
  ]},
];

export type LibCard = { id: string; no: string; title: string; kind: string; cat: string; note: string; src: string };

export const CL_CARDS: LibCard[] = [
  { id: "candle", no: "CL-01", title: "日K + BB + SMA", kind: "candle", cat: "技術", note: "ADJ OHLC · BB(20,2) · SMA 5/10/20/60/120/240 · 量透明 0.75。", src: "Dashboard · Resonance" },
  { id: "area", no: "CL-02", title: "指數走勢面積", kind: "area", cat: "技術", note: "折線與面積同色。漲紅跌綠。面積 α0.6。", src: "週報 / 地圖" },
  { id: "stack", no: "CL-03", title: "同色系堆疊面積", kind: "stack", cat: "技術", note: "大型 / 中型 / 小型。α 0.60 / 0.42 / 0.26。", src: "Resonance" },
  { id: "multiline", no: "CL-04", title: "多指數歸一", kind: "multiline", cat: "技術", note: "基期 100。端點標籤。軸可重縮。", src: "族群輪動" },
  { id: "instbar", no: "CL-05", title: "三大法人買賣超", kind: "instbar", cat: "籌碼", note: "買超實色、賣超 0.5。投信中主動 ETF 紅框，不另開圖。", src: "Chip · Resonance" },
  { id: "dual", no: "CL-06", title: "維持率 / 券資比", kind: "dual", cat: "籌碼", note: "左維持率、右券資比。130 警戒虛線。", src: "資券" },
  { id: "heat", no: "CL-07", title: "相關熱力", kind: "heat", cat: "統計", note: "對角群內。紅升綠降。遮上三角。", src: "Grouping" },
  { id: "bar2", no: "CL-08", title: "財政收支堆疊", kind: "bar2", cat: "總經", note: "收入向上、支出向下。右軸餘額線 α0.7。", src: "財政" },
  { id: "geo", no: "CL-09", title: "世界指數地圖", kind: "geo", cat: "地圖", note: "色＝漲跌，大小＝幅度。", src: "Dashboard" },
  { id: "waterfall", no: "CL-10", title: "瀑布分解", kind: "waterfall", cat: "總經", note: "基準 → 因子 → 合計。紅升綠降。", src: "USD FX" },
  { id: "gauge", no: "CL-11", title: "風險量表", kind: "gauge", cat: "風險", note: "綠安全 / 黃留意 / 紅警戒。", src: "Risk Engine" },
  { id: "ridgeline", no: "CL-12", title: "脊線堆疊", kind: "ridgeline", cat: "技術", note: "向下不重疊。共用標尺，各自基線。", src: "Resonance" },
];

export const CL_CATS = ["全部", "技術", "籌碼", "統計", "總經", "地圖", "風險"] as const;

export const COV_COLS = ["日K", "面積", "堆疊", "多線", "法人", "雙軸", "熱力", "雙向", "地圖", "瀑布", "量表"] as const;

export const COV_ROWS: { file: string; marks: number[] }[] = [
  { file: "Dashboard Standard", marks: [1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0] },
  { file: "Chip Analysis", marks: [0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0] },
  { file: "Stock Grouping", marks: [0, 1, 1, 1, 0, 0, 1, 0, 0, 0, 0] },
  { file: "Commodities", marks: [0, 1, 0, 1, 0, 1, 1, 0, 0, 0, 0] },
  { file: "USD FX & Rates", marks: [0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0] },
  { file: "Global Macro", marks: [0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0] },
  { file: "US Macro Pulse", marks: [0, 1, 1, 1, 0, 1, 0, 1, 0, 0, 0] },
  { file: "Taiwan Active ETF", marks: [0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0] },
  { file: "Event Timeline", marks: [0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0] },
  { file: "Risk Engine", marks: [0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 1] },
  { file: "Market Risk Frame", marks: [0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0] },
  { file: "Weekly Report", marks: [0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0] },
];

export type VapChart = { id: string; title: string; code: string; group: string; groupTitle: string };

export const VAP_GROUPS: { id: string; title: string; en: string; charts: { id: string; title: string; code: string }[] }[] = [
  { id: "single", title: "單軸", en: "Single-Axis", charts: [
    { id: "line", title: "折線 Line", code: "VAP-CH-01" },
    { id: "area", title: "面積 Area", code: "VAP-CH-02" },
    { id: "bar", title: "直條 Bar", code: "VAP-CH-03" },
    { id: "hbar", title: "橫條 H-Bar", code: "VAP-CH-04" },
    { id: "scatter", title: "散點 Scatter", code: "VAP-CH-05" },
  ]},
  { id: "stack", title: "堆疊", en: "Stacked", charts: [
    { id: "sarea", title: "堆疊面積", code: "VAP-CH-06" },
    { id: "sbar", title: "堆疊直條", code: "VAP-CH-07" },
    { id: "sbar100", title: "百分比堆疊", code: "VAP-CH-08" },
  ]},
  { id: "indiv", title: "個別", en: "Small Multiples", charts: [
    { id: "multi", title: "個別小圖", code: "VAP-CH-09" },
    { id: "gbar", title: "並列直條", code: "VAP-CH-10" },
  ]},
  { id: "dual", title: "雙軸", en: "Dual-Axis", charts: [
    { id: "dline", title: "面積 × 折線", code: "VAP-CH-11" },
    { id: "dbarline", title: "條 × 線", code: "VAP-CH-12" },
  ]},
  { id: "adv", title: "進階", en: "Event · Heat · Map", charts: [
    { id: "evtmx", title: "事件矩陣", code: "VAP-CH-13" },
    { id: "corrheat", title: "相關熱力", code: "VAP-CH-14" },
    { id: "brush", title: "區間量測", code: "VAP-CH-15" },
    { id: "map", title: "地圖", code: "VAP-CH-16" },
  ]},
  { id: "rolling", title: "滾動與技術", en: "Rolling · TA", charts: [
    { id: "roll", title: "滾動報酬", code: "VAP-CH-17" },
    { id: "rollcorr", title: "滾動相關", code: "VAP-CH-18" },
    { id: "rollsharpe", title: "移動夏普", code: "VAP-CH-19" },
    { id: "sortino", title: "Sharpe × Sortino", code: "VAP-CH-20" },
    { id: "radar", title: "風險雷達", code: "VAP-CH-21" },
    { id: "alpha", title: "Alpha 超額", code: "VAP-CH-22" },
    { id: "econcal", title: "經濟日曆", code: "VAP-CH-23" },
    { id: "backtest", title: "Rank-IC 衰減", code: "VAP-CH-25" },
    { id: "intraday", title: "當日 × 量", code: "VAP-CH-26" },
    { id: "candle", title: "K 線 × 均線", code: "VAP-CH-27" },
    { id: "spotfut", title: "現貨 × 期貨", code: "VAP-CH-28" },
  ]},
  { id: "fund", title: "基本面", en: "Consensus", charts: [
    { id: "consensus", title: "共識目標價", code: "VAP-CH-24" },
  ]},
];

export const VAP_CHARTS: VapChart[] = VAP_GROUPS.flatMap((group) =>
  group.charts.map((chart) => ({ ...chart, group: group.id, groupTitle: group.title })),
);

export const PLOTLY_MAP = [
  "01 折線 Scatter lines · 02 面積 fill tozeroy",
  "03 直條 Bar · 04 橫條 orientation h · 05 散點 markers",
  "06 堆疊面積 stackgroup · 07/08 barmode stack / relative",
  "09 小圖 make_subplots · 10 並列 group",
  "11/12 雙軸 secondary_y",
  "13 事件 vline · 14 熱力 zmid 0 + 遮罩",
  "15 圈選 dragmode select · 16 地圖 scattergeo",
  "17–22 滾動與 Alpha · 23 經濟日曆 · 24 共識",
  "25 Rank-IC · 26 價量共享 X · 27 Candlestick+BB · 28 現貨期貨歸一",
];

export const ALIGN_ROWS = [
  { ext: "Plotly graph_objects", via: "VAP-CH-01..28", note: "生產渲染 · 對齊不改寫" },
  { ext: "SAP GRAPH_MATRIX", via: "VAP-CH-01..16", note: "圖型庫別名" },
  { ext: "SAP LIST_VIEWER", via: "VAP-CH-03/04/07", note: "條狀 / 堆疊" },
  { ext: "MSP Gantt", via: "VAP-CH-09", note: "個別小圖" },
];

export const DATA_RULES = [
  "股票與指數用調整後價格。拆分時量能反向調整。",
  "台股上漲紅、下跌綠。",
  "雙軸：一個面積、一個對比色線。左右刻度間隔數相同。",
  "刻度族只准 2 / 2.5 / 5 / 10。",
  "事件線寬 0.8、區間透明 0.3。水平線只做基準，實線 0.8。",
  "相關熱力中線為零，遮上三角。",
  "空值價格以前一交易日遞補。空值成交量不遞補。",
  "技術指標只用調整後價格。量能指標用量能調整後的量。",
  "堆疊圖時間軸絕對對齊。日與月並列時對齊到期末。",
  "台股對美股相關落後一個交易日。",
  "共識目標價畫成水平虛線，線粗 0.8、透明 0.8。",
];

export const LAYOUT_RULES = [
  "表頭鎖死。印章 60px，與右側三行同高。",
  "只留左欄。收合 1.65rem，展開不超過 15.5rem 或 42% 視窗，180ms。",
  "左欄放各系統的 GATE：VAP、VCGC、VDF、VRN、VQG。",
  "主舞台是具名區域。沒有右欄。",
  "卡片一行均分。四列是圖示、數字、中文、備註，橫向對齊，文字靠右。第三行可換行，不斷字。",
  "卡片收合與左欄同一套。收合後只留線框圖示。",
  "中文與左欄頁籤同為 12px。數字 21px。圖示 16px。",
];

export const HIERARCHY_RULES = [
  "第一層是標題與卡片數字。標題 19px、字重 800、墨色。數字 21px、字重 800。漲紅跌綠只用於漲跌，不用來裝飾。",
  "第二層是中文名稱與區塊標題。名稱 12px、字重 600、次墨色。區塊標題用展示字、字重 800。",
  "第三層是備註與表頭副標。備註 12px、字重 500、MUTE。副標 10.5px、MUTE。不跟數字搶。",
  "第四層是狀態。眉題 10px 等寬、大寫、MUTE。墨條上的藥丸 7.5px。對接狀態靠右，用底色而不是加大字。",
  "圖示是線框，16px，不填色。收合後圖示升成該卡唯一的訊號，文字退場。",
  "左欄是控制，低於主舞台。舞台內容先被讀到，欄內輸入其次。",
];

export const SSOT_RULES = [
  { key: "palette", rule: "via|deep|set2|tab10|paired|muted|pastel|cb" },
  { key: "lineWidth", rule: "0.5–6，步進 0.5" },
  { key: "lineOpacity", rule: "0–1，預設 0.9" },
  { key: "fillOpacity", rule: "0–1，預設 0.4" },
  { key: "frame", rule: "boolean" },
  { key: "grid", rule: "boolean" },
];

export const DATA_SOURCES = ["TWSE", "TPEX", "SITCA", "MOPS", "yfinance", "FactSet", "FRED", "EPFR", "HKEX"];

export const TW_PANELS: { id: string; name: string; en: string; fixed: boolean }[] = [
  { id: "price_main", name: "價格", en: "調整後 K", fixed: true },
  { id: "volume", name: "成交量", en: "Vol + MA20", fixed: true },
  { id: "macd", name: "MACD", en: "DIF / DEA", fixed: false },
  { id: "rsi_kd", name: "RSI · KD", en: "RSI14 + %K%D", fixed: false },
  { id: "obv", name: "OBV", en: "能量潮", fixed: false },
  { id: "atr_natr", name: "ATR", en: "ATR + NATR", fixed: false },
  { id: "inst_flow", name: "三大法人", en: "堆疊 × 匯率", fixed: false },
  { id: "inst_holding", name: "持股比", en: "外資投信自營", fixed: false },
  { id: "margin_credit", name: "融資融券", en: "餘額 + 比", fixed: false },
  { id: "futures_position", name: "期貨未平倉", en: "價 × 淨額", fixed: false },
  { id: "day_trading", name: "當沖", en: "比 × 金額", fixed: false },
  { id: "normalized_price", name: "歸一", en: "基期 100", fixed: false },
  { id: "risk_hv_dd", name: "波動回撤", en: "HV + DD", fixed: false },
  { id: "risk_beta_corr", name: "Beta 相關", en: "60 日", fixed: false },
];

export const REQUEST_CONTRACT = `{
  "request": "chart_library",
  "universe": { "market": "TW", "exchange": ["TWSE", "TPEX"] },
  "sources": ["TWSE", "TPEX", "SITCA", "MOPS", "yfinance", "FactSet", "FRED"],
  "verify": "double_identity",
  "sink": { "export": "chart_library.json" }
}`;
