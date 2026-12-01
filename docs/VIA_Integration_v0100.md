# VIA 五系統 HTML 介面與 VQG／VAP 引擎整合

## def 01 分工與版本

VDF擷取原始資料，Parquet保存正本，DuckDB讀取與管理；VQG管理定義、參數、計算政策與測試；VAP呈現圖表、矩陣與簡易Pivot。VCGC與VRN保留自己的入口、正本及管理器，透過明確契約提供收據或已核實欄位。本版不把任何一個系統改成其他系統的唯一入口。

VAP基線為`65513cadda614ba98c3ee11f9a9a9a2f66ed2aa2`。VQG定義基線為movies-dataset PR #833的`3e2c3ad2e8994f7c43724623bf50e92c0f7cc942`：220筆來源登錄（有概念重疊）、44項完善定義、275筆參數、34筆政策、32類原始資料需求。公開HTML與catalog.ts是經SHA-256核對的顯示投影，不是第二套可自行發號的SSOT。上游規格變更後才用`catalog:sync`重建。

| 系統 | 本版接點 | 實作／驗證範圍 |
|---|---|---|
| VCGC | `/systems`讀取管理器收據 | 收據契約、歸屬、有效期限與測試範圍檢查；未連本機管理器 |
| VDF | 多個價格Parquet檔／資料夾 | DuckDB正規欄位與PIT讀取；不取代現役擷取器 |
| VRN | 財報／研報欄位與自己的收據 | 收據接點已做；EPS/BVPS/DPS等真實文件管線待接 |
| VQG | `src/lib/vqg/compute.ts`及本機bridge | 候選計算核心、輸出Parquet、驗證與來源契約 |
| VAP | SYNCHRONIZER與四個整合分頁 | 完整內容比對、來源狀態、價格／量值／指標／Pivot及定義UI |

## def 02 操作介面

預設進入VQG資料頁，沒有來源時顯示待接。按「讀取VQG」才讀取；切換或失敗不以舊資料、隨機數或0補值。這裡只展示VQG提供的結果，VAP不重算正式指標。

「五系統」顯示分工與本輪收據；「指標定義」顯示原分類矩陣；「原始資料清單」可搜尋32項輸入與欄位。既有個股畫面保留在「示範個股」並標示合成來源。全球資金保留2026-06-29的15條FIS與30列族群快照；κ不反推不存在的z、不重算FIS。總經仍待真實來源。拆月營收仍明示0.31/0.34/0.35示範，不冒稱MOPS。

價格圖沿用容器尺寸，融資／融券各120px堆疊圖。視覺鎖定與三行頁首保留。正式資料的成交量、成交值預設扣當沖；原始值可切換作對照。簡易Pivot只把已算好的最後10筆轉置顯示，不新增另一套算法。

## def 03 VDF價格Parquet契約

一列是一個證券、一個交易日、一個來源修訂。多資料夾只讀Parquet，最多1024檔、5層。必要欄位名稱可在本機設定的`columns`物件映射；只接受欄名，不接受SQL運算式。缺少欄位不猜測。所有設定均為執行參數，不寫個人Windows路徑到程式。

| 欄位 | 需求 |
|---|---|
| security_id | 字串，完整證券識別；不自行猜`.TW`／`.TWO` |
| trade_date | 有效YYYY-MM-DD；交易日由VDF提供，不自行補假日 |
| adj_open / adj_high / adj_low / adj_close | 同一還原基礎、有限正數；高低價一致 |
| price_basis_id | 同一批歷史須一致；只有Adj Close不能冒充四個還原價 |
| source_id | 明確來源；多來源須指定，不能依數值相同合併不同來源 |
| available_at | 含明確時區的可用時間；不能缺漏或早於觀測日 |
| revision_seq | 非負整數；同一修訂鍵內容衝突即拒絕 |
| volume_shares / volume_unit | 原始量與單位；扣量只接受SHARE |
| turnover_value / currency | 原始值與幣別；本版扣值採TWD |
| daytrade_volume_shares / daytrade_counting_basis | PAIRED_SINGLE_SIDE，或明示BOTH_SIDES_COUNTED後除2 |
| daytrade_buy_value / daytrade_sell_value / daytrade_value_basis | 原始兩側金額，BUY_SELL_SIDES |
| deduction_count | 必須0；已扣過不再次扣除 |
| benchmark_adj_close / benchmark_id / benchmark_basis_id | 可缺；Beta只接受同基礎且明確識別的配對基準 |

量值欄位可缺，缺漏時相關指標回null並計數，價格圖可保留。Vn=原量−同口徑當沖量。An=原值−(當沖買進值+賣出值)/2是研究用參與等值proxy，並非精確逐筆非當沖額或真正資金淨流入。幣別、單位、扣除次數及來源定義不符時不得補0或裁成0。

同一時點先篩`available_at <= as_of`，再選當時最新修訂。完全相同的重疊分片可去重；同修訂鍵不同內容必須停下；不同來源不自動取平均。無可用資料時404，不回傳示範。5000日上限明示而非靜默截斷；指標先用完整可用歷史暖機，再切顯示期間。

CSV、Google Sheets、JSON、SQLite、SQL及其他原始格式的來源介面仍由VDF先正規化為此Parquet契約；現役擷取器是否實作、權限與歷史完整性仍待VDF核實。不得把「需求清單存在」寫成「擷取已完成」。

## def 04 VQG計算與專屬參數

候選核心覆蓋SMA／EMA／WMA／HMA／KAMA、MACD、ADX/DMI、Ichimoku、SuperTrend、VWMA、RSI、KD、BIAS、CCI、Williams、MOM、ROC、AO、StochRSI、UO、Bull/Bear、BB、ATR、ATR%、Keltner、Donchian、SAR、Chandelier、OBV、MFI、CMF、Force、A/D、Vn／An、波動率與Beta。日VWAP只提供從本批歷史起點累積的HLC3×Vn參考，沒有逐筆實際成本意義。38項為候選實作／變體，不等於38項全部完成獨立數值驗收。

RSI14用Wilder，平盤50；另可呼叫RSI6。MACD12/26/9採SMA種子，Histogram為1倍。KD9/3/3採台灣RMA、種子50，未混用原始RSV或SMA Stochastic。EMA固定profile預設21（顯示輸出含8/12/21/26/55），不能把RSI、MACD、KD套成所有MA天數。Wilder ATR與ADX的種子及暖機均在程式與測試明示。

Beta預設252日配對樣本報酬；基準缺漏或基礎不符回null。波動率用樣本標準差與252年交易日假設。當日RSI歷史位置只看t−1以前252日（至少202有效），不足時退120日（至少96有效）；不向後看、不用全樣本調門檻。

ADL需要當時完整成分；VIX需要官方序列；Alpha、Sharpe、Sortino與正式MDD需要無風險利率、目標及含成本策略淨值等。這6項維持BLOCKED_REQUIRED_INPUT；價格回撤另標PRICE_DRAWDOWN_PROXY，不冒稱策略最大回撤。220筆登錄中的其餘研究／估值／族群指標保留規格與依賴，不能冒稱全數已運算。

## def 05 Bridge與輸出

本機bridge是獨立VQG服務，只有GET，不是VAP雲端程式的檔案讀取後門。以Node 24（或支援TypeScript strip的Node 22.13+）執行。價格來源需由VDF準備並設定。例：

```text
npm run vqg:serve -- --config ./vqg.local.json
npm run vqg:export -- --config ./vqg.local.json --symbol 2330 --output ./vqg-output
```

設定檔是本機參數，不是行情輸出。`prices`為路徑陣列、`columns`為欄名映射、`origins`為明確允許的介面來源、`receipts`為VCGC／VDF／VRN各自標準收據路徑。相對路徑以設定檔為基準。不要把含本機路徑、機密或真實行情的設定及輸出上傳。

| 路徑 | 內容 |
|---|---|
| GET /health | 自己的服務狀態；設定存在不等於資料驗證通過 |
| GET /catalog | 固定版VQG定義摘要及32類需求 |
| GET /snapshot?security_id=2330&limit=240 | 可用歷史計算後的VAP結果契約 |
| GET /systems | 五系統狀態；他系統狀態只讀自己的收據 |

snapshot支援含時區的`as_of`及明確`source_id`；其他參數或重複參數拒絕。無任意SQL、URL抓取、寫入端點或上傳原件端點。只綁本機127.0.0.1，核對Host及Origin；雲端介面來源需明確列入允許清單，瀏覽器可能另外要求本機網路存取權限。

正式資料輸出僅Parquet。HTTP中的JSON是傳輸DTO，不另產生JSON行情資料庫。輸出用完整內容ID分片；相同內容驗證後NOOP，新內容寫新檔，先驗證筆數與逐值回讀才原子切換。不同顯示期間不能覆蓋同一檔。DuckDB可對輸出分片建立只讀視圖；raw來源永遠不由VAP改寫。

## def 06 同步與相容性

FNV-1a短指紋保留作顯示提示，COMMIT／NOOP判斷改用版本化完整canonical內容。測試有兩份真實32-bit碰撞內容；雜湊相同仍須升版。舊Binding缺少canonical時會重新對接一次，不拿舊短指紋當等價證據。expectedRevision不符仍CONFLICT。VQG定義版本、結果ID、顯示期間、口徑及選取指標皆納入語義內容。

VAP不變更Grok既有73項算法，也不將本候選核心當成v0106／Grok引擎已等價的證明。正式更版須補逐項數值oracle。Node DuckDB元件只在本機bridge與測試載入，不放進VAP瀏覽器bundle；Vercel前端不假設能讀使用者硬碟或啟動本機程序。

## def 07 收據與驗收

他系統收據契約為VIA.SYSTEM.RECEIPT/1，必須owner吻合，具observed_at、valid_until、revision、scope及passed／failed／not_run計數。效期由該管理器明示；過期變灰，fixture綠降黃，失敗或未跑卻宣告綠視為矛盾。未支援的舊收據格式須另建已驗證轉接器，不能猜測成功。

驗收包含：型別檢查、正式建置、既有回歸、32-bit碰撞、RSI／EMA／MACD／KD手算、ATR／ADX平盤、因果不變性、扣當沖單位及缺值、多資料夾重疊、PIT修訂、衝突與多來源、Parquet逐值回讀、HTTP唯讀與Origin、收據有效期限，以及開發／正式建置桌面與手機畫面。結果以本PR驗證紀錄為準。GitHub CI新增Linux與Windows候選核心測試；CI Windows通過也不等於使用者Windows本機資料庫已驗收。

## def 08 分階段接線

1. 本PR：合併顯示投影、候選核心、只讀資料bridge、完整內容同步與五系統介面；以合成fixture驗證。
2. VDF／VRN：對照真實表頭、單位、可用時間、修訂及產品證據；由自己的管理器補缺；保留原來源。
3. VQG：對既有17項／Grok73項逐一建立公式與種子等價測試，核定動態Benchmark；補正式發號、獨立財務與族群計算。
4. 故事族群：先完成產品證據與當時名單，再做去大盤、leave-one-out、Leader／Peer／Lagger／Irrelevant、動態規模分層及跨群整體去重。未取得名單不得以既有30列快照冒充已核實分類。
5. 研究回測：以當時可得資訊、滾動訓練／驗證／樣本外、交易成本／停牌／下市／公司事件、回撤與失效門檻驗證。重疊族群的整體成交量值／市值取聯集，不能重複加總。尚未完成真實回測，不宣稱能辨識主力身分或保證提前布局。
