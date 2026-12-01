import { useState } from "react";

const SYSTEMS = [
  {
    id: "VCGC",
    role: "啟動",
    body: "via-vcgc mcp。一個平台最多 5 個 MCP。先預覽再套用，秘密不寫進設定檔。這個動詞不讀寫 VDF、VRN、VCGC 的正本。",
  },
  {
    id: "VDF",
    role: "資料",
    body: "表頭契約是 VIA.OutputHeaders.fragment.v1 r34，六張表、欄序固定。主鍵例：台股清單 code+market，持股 portfolio_date+etf_ticker+holding_ticker。movies 的 year/genre/gross 是另一份 Streamlit 表，不在這份契約裡。",
  },
  {
    id: "VRN",
    role: "擷取",
    body: "三引擎的 E1：檔案進、Markdown 與內容 IR 出。PDF、HTML、試算表走這條。MCP 設定不覆蓋擷取帳。",
  },
  {
    id: "VQG",
    role: "閘門",
    body: "VIA_HTML_UI 已過的閘：契約 20/20、跨頁同步 11/11、啟動流程 7/7、E2E 54/54。視埠 1440、768、390。",
  },
] as const;

export function SystemsDesk() {
  const [on, setOn] = useState(false);
  return (
    <div className="via-stack">
      <p className="text-[10.5px] leading-snug text-ink-2">
        這張台是 VeritasAutoPlot。引擎只有 SYNCHRONIZER：參數寫進指紋，同步才升版。VCGC 只啟動介面。
      </p>
      <button type="button" onClick={() => setOn(true)} disabled={on} className={`h-8 border px-2 text-xs ${on ? "border-line text-mute" : "border-ink bg-ink text-paper"}`}>
        {on ? "VCGC 已啟動" : "啟動 VCGC · 展開四個介面"}
      </button>
      <ul className="grid gap-[9px] sm:grid-cols-2">
        {SYSTEMS.map((item) => (
          <li key={item.id} className="border border-line bg-paper px-[9px] py-[7px]">
            <p className="font-mono text-[8px] tracking-widest text-mute">{item.role}</p>
            <h3 className="font-display text-sm font-extrabold">{item.id}</h3>
            <p className="mt-1 text-[10.5px] leading-snug text-ink-2">{on ? item.body : "未啟動。"}</p>
          </li>
        ))}
      </ul>
      {on && (
        <p className="font-mono text-[10px] text-mute">
          入口 ui/VIA-Complete-System.html · 同步 ui/VIA-SYNCHRONIZER-Standalone.html · 引擎 python3 VIA_MCP_Engine/VIA_MCP_Engine_v0102.py serve
        </p>
      )}
    </div>
  );
}
