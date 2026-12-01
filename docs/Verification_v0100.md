# VIA整合候選版驗證紀錄 · 2026-12-02

## def 01 交付範圍

VAP基線65513ca；VQG規格來源3e2c3ad2。五系統HTML分工／收據入口、VQG資料與定義、32類輸入、候選計算核心、Parquet／DuckDB介接、完整內容同步及簡易Pivot已寫入程式。此紀錄不代表已合併main或正式啟用。

## def 02 已執行

| 檢查 | 結果 |
|---|---|
| npm run typecheck | PASS；含新增VQG TypeScript核心與資料契約 |
| npm run build | PASS；VAP正式bundle完成；未設定DATABASE_URL的遷移明示略過 |
| npm test | 265 PASS、0 FAIL、4 SKIP；4項是未隨GitHub匯出的平台作者文件檢查，不是功能驗收 |
| npm run test:vqg | 13 PASS；含實際DuckDB／Parquet／HTTP，資料為合成fixture |
| npm run test:matrix | PASS；220來源列、44完善profiles、參數／過濾／缺值政策及JS語法 |
| 原生DuckDB瀏覽器依賴檢查 | PASS；瀏覽器assets無DuckDBInstance、node-bindings或libduckdb |
| 定義投影與公開資料邊界 | PASS；來源commit與SHA-256核對，HTML無Library ID、私有Page ID或本機個人路徑 |
| git diff --check | PASS |

13項VQG案例包括：真實32-bit碰撞仍COMMIT；舊Binding遷移與版本衝突；單位／已扣次數／缺值；RSI手算與EMA種子；MACD線性價格oracle與TW KD9/3/3；平盤ATR／ADX／BB／MFI；樣本Beta；未來資料變更不影響過去輸出；缺量不補0；多夾重疊去重；PIT修訂與同鍵衝突；schema／來源／時區／注入拒絕；Parquet逐值回讀與不同期間分片；HTTP唯讀／Origin；五系統收據效期與scope。若同一案例有多個斷言，不擅自另報更多測試數。

既有模板測試修正為明確的測試fixture，避免依賴未匯出的.grok設定或工作區VAP標題。原登入／權限流程未改；平台品牌與注入器保留。來源定義矩陣為原規格的完整顯示投影，未正式發號或改動Grok73項算法。

## def 03 畫面檢查受限

桌面／手機及正式建置畫面煙測尚未通過。此環境缺少可執行的Playwright Chromium，官方瀏覽器下載失敗；雲端預覽亦未能取得本機頁面存取權。未產生可用的畫面證據，不能把建置成功當成UI成功。開發伺服器另需此隔離環境專用的網路介面資訊fallback，該fallback不在產品程式或提交中。

因此保留草稿PR及介面驗收待辦；尚未核對手機溢出、畫面尺寸、互動效果或正式主機渲染。

## def 04 未執行／未核實

- 使用者Windows本機的VDF Parquet資料、資料夾、真實表頭、來源數量、歷史覆蓋與單位。
- VCGC／VDF／VRN現役管理器及原生收據轉接；缺收據保持待接，範例收據不是實機證據。
- VQG v0106原生17項／Grok73項與本候選核心的逐值等價；38項候選公式不等於38項獨立驗收完成。
- 真實故事族群產品名單、去大盤四類分類、價格／量值輪動、跨國估值抓取、月營收及真實策略回測。
- 其他來源轉接器、Google Sheets授權、SQL連線與來源權限；本版可執行輸入是已正規化Parquet。
- 正式SSOT發號、現役入口啟用及主機closeout。

CI已新增Linux／Windows候選引擎契約與正式建置檢查；實際CI結果以GitHub PR顯示為準，不預先宣告成功。
