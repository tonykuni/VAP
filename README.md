# VAP · VQG / VIA 整合

VDF擷取 → Parquet正本 → DuckDB讀取 → VQG定義與計算 → VAP呈現。VCGC與VRN透過自己的資料／收據介面接入，保留各自管理器。

介面新增五系統、VQG資料、220筆來源定義矩陣（不是220種算法）及32類原始資料需求。正式資料預設扣當沖量值，保留缺值與證據；可勾選指標及使用簡易Pivot。沒有來源時顯示待接，不以示範代替。既有個股與拆月營收明示合成；FIS仍為2026-06-29快照，κ不回推／重算。

VAP引擎仍為SYNCHRONIZER：FNV短碼作提示，完整canonical內容決定NOOP，版本不符仍CONFLICT。VQG CORE為獨立候選計算模組；正式數值等價、本機資料庫及回測驗收尚待完成。

```text
npm ci
npm run dev
npm run test:vqg
npm run test:matrix
npm run typecheck
npm run build
```

本機VQG橋接與Parquet輸出可用`vqg:serve`／`vqg:export`，須先設定VDF來源。完整分工、欄位、參數、HTTP／收據契約、風險與階段計畫見[整合規格](docs/VIA_Integration_v0100.md)。Node DuckDB只由本機bridge載入，前端不假裝能直接存取個人硬碟。
