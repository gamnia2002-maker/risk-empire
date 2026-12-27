# PROJECT_NOTES.md：RISK HOUSE｜風險事務所

最後更新：2026-12-27（UTC+8）
當前分支：`main`
狀態：v0.1 MVP（PR #1）已核准合併至 `main` 並部署至 GitHub Pages（`https://gamnia2002-maker.github.io/risk-empire/`）

## 1. 專案定位與不可違背鐵律
・遊戲名稱：《RISK HOUSE｜風險事務所》（英文：RISK HOUSE；2026-12-27 由蓋瑞定案，原名《RISK EMPIRE｜風險帝國》。GitHub Repo `gamnia2002-maker/risk-empire`、網址路徑 `/risk-empire/`、IndexedDB 資料庫名稱 `risk-empire` 與 localStorage 鍵值維持不變，確保既有存檔與書籤完全保留）
・定位：60% 經營養成＋40% 商業產險保經專業，單人即時模擬（可暫停／1x／3x），Local-First（無後端、無登入、無付費 API）。
・視覺風格：精品商務微縮風（深海軍藍 `#0F1E33`、暖灰、象牙白、胡桃木、霧面玻璃隔間、香檳金點綴），2.5D 等角俯視辦公室＋樓層切換架構（v0.1 開放 1F，預留 2F+ 擴建資料模型）。
・技術棧：React＋TypeScript＋PixiJS＋Zustand＋Vite＋IndexedDB＋Vitest＋Playwright。
・保經核心原則：
  ・保經公司不自行承保，也不將客戶賠款列為自身損益。
  ・核心樂趣在人才長才配置、資源調度、重大理賠與跨部門決策，絕不做成繁瑣 ERP。
  ・核心模擬引擎（`src/engine/`）為唯一權威狀態來源，完全獨立於 React、PixiJS 與瀏覽器 API。
・發布鐵律：未經 Gary Chen 明確核准，嚴禁合併至 `main` 或部署上線至 GitHub Pages。

## 2. 已核准開發分工與額度停損
・第一輪（Phase A 至 C）：Codex（`gpt-6.3-astra medium`），檢查點 200,000／硬停損 250,000 non-cached tokens，實際消耗 **245,913**。
・第二輪（Phase C 平衡微調＋Phase D 至 F）：Codex（`gpt-6.3-astra medium`），檢查點 240,000／硬停損 300,000 non-cached tokens，實際消耗 **236,393**（未觸及檢查點與硬停損）。
・雙輪累計 Codex 消耗：**482,306 non-cached tokens**（公式：`input_tokens - cached_input_tokens + output_tokens`）。
・獨立審查（Claude Code `Opus 5.6`）：本機 `claude auth status` 顯示 `loggedIn: false`，本輪依夜間代理核准先以靜態與帳務／存檔防呆稽核覆核，待 Gary 補登 Claude Code 後再視需求補跑獨立審查；目前 5 小時配額消耗 **0%**。

## 3. v0.1 開發階段追蹤
・[x] Phase A：專案初始化與架構契約（58,203 non-cached tokens）
・[x] Phase B：核心模擬、財務及存檔（85,635 non-cached tokens）
・[x] Phase C：四大部門、客戶、徵才、24 事件及 300 場模擬（102,075 non-cached tokens）
・[x] Phase C 平衡微調：商機到期、CE 產能、積案分離與 300 場全達標（38,173 non-cached tokens）
・[x] Phase D：2.5D PixiJS 等角辦公室、A* 尋路、16 名自主人物與觸控鏡頭（59,994 non-cached tokens）
・[x] Phase E：React 桌機與 iPhone 專屬響應式介面、Zustand 迴圈、IndexedDB 存檔與 Playwright E2E（138,226 non-cached tokens）
・[x] Phase F：靜態／帳務／存檔稽核、98 項 Vitest、16 項 Playwright E2E、5 張桌機／iPhone 關鍵截圖視覺驗收與 PR 更新（0 額外 Codex tokens）
・[ ] Claude Code 獨立 worktree 審查（待 Gary 重新登入 Claude Code）

## 4. 規格文件索引
・`docs/GDD.md`：核心遊戲規則、四大部門任務流、屬性與長才、保經財務防重複結算、設備與成長。
・`docs/BALANCE.md`：開局數值、4 名初始員工、4 種產業、24 個事件模板、平衡驗收目標。
・`docs/BALANCE_REPORT.md`：300 場長期平衡模擬最新數據報告。
・`docs/IMPLEMENTATION_PLAN.md`：技術架構、目錄結構、Phase A 至 F 交付規格與驗收標準。

## 5. v0.1 第二輪最終驗收結果（2026-12-27 UTC+8）

### 300 場長期平衡模擬達標結果（3 策略 × 100 種子 × 24 個遊戲月）
・**保守策略（Conservative）**：存活率 **100%**（目標 80–100%）、期末現金中位數 **NT$2,037,651**、新約轉換率 **41.37%**（目標 40–75%）、續保率 **82.75%**、最長任務積案 **59 天**。
・**平衡策略（Balanced）**：存活率 **92%**（目標 75–95%）、期末現金中位數 **NT$3,620,042**、新約轉換率 **57.55%**（目標 40–75%）、續保率 **84.47%**、第 12 月客戶數 **26.5**、期末人數 **6**、每月決策 **4**、最長任務積案 **59 天**。
・**激進策略（Aggressive）**：存活率 **53%**（目標 30–80%）、期末現金中位數 **NT$730,270**、新約轉換率 **68.73%**（目標 40–75%）、續保率 **85.52%**、最長任務積案 **20 天**。
・**核心不變量與帳務稽核**：**0 筆**不變量違反、**0 筆**重複佣金／重複收款、**0 筆**重複事件決策。

### 自動化測試、打包與靜態稽核
・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離檢查）：通過。
・`npm test`（Vitest）：**16 個測試檔、98/98 項全數通過**（含尋路、辦公室格位、渲染橋接、300 場長期平衡模擬）。
・`npm run test:e2e`（Playwright 覆蓋 Chromium 1440×900、WebKit 桌機、Mobile WebKit 390×844 與 375×667）：**16/16 項全數通過**，0 console error，0 page error，手機端零水平溢位（`scrollWidth === innerWidth`）且觸控目標皆達 44×44px 以上。
・`npm run build`（Vite 正式打包）：總 JS gzip 約 **276 kB**（遠低於 700 kB 門檻；主程式 chunk 104.62 kB、OfficeScene 94.97 kB）。
・靜態隔離與規範稽核：`src/engine/` 0 處 React／PixiJS／DOM 匯入；`src/ui/` 與 `src/i18n/` 0 個破折號；`ledger.ts` 嚴守整數運算與 `transactionKey` 防重複過帳，禁止將客戶賠款列入保經損益；`saveManager.ts` 具備 Web Locks 寫入租約、3 份備份、schema 驗證與無效 JSON 匯入攔截。

### 已視覺驗證之關鍵截圖（`artifacts/v0.1/`）
・`artifacts/v0.1/desktop-1440-main.png`：桌機 1440×900 主場景、HUD、樓層切換與 2.5D 等角辦公室。
・`artifacts/v0.1/desktop-1440-panel.png`：桌機 1440×900 經營財務滑出面板（保經損益結構清晰、不遮蔽 2.5D 主畫面）。
・`artifacts/v0.1/iphone-390-main.png`：iPhone 390×844 主畫面與底部導覽列（零溢位）。
・`artifacts/v0.1/iphone-390-sheet.png`：iPhone 390×844 人才招募與團隊全螢幕面板。
・`artifacts/v0.1/iphone-375-main.png`：iPhone 375×667 小螢幕主畫面（零溢位、無裁切）。

## 6. 殘餘風險與待辦
・Claude Code 本機尚未重新登入，待 Gary 登入後可決定是否補跑獨立 worktree 審查。
・Playwright WebKit 僅能模擬版面與互動，仍待 Gary 於 iPhone Safari 實機體驗操作手感與 30 FPS 效能表現。
・PR #1 尚未合併至 `main`，亦未部署至 GitHub Pages，靜候正式核准。

## v0.1 上線紀錄（2026-12-27 UTC+8）
・PR #1（`feat/v0.1-mvp`）已獲核准並合併至 `main`。
・GitHub Pages 正式站：`https://gamnia2002-maker.github.io/risk-empire/`（由 `.github/workflows/deploy-pages.yml` 自動建置部署）。

## v0.2＋v0.3 開發與驗收紀錄（PR #2，2026-12-27 UTC+8）
・分支：`feat/v0.3-brokerage-and-life`（待審核核准，嚴禁私自合併至 `main`）。
・**Codex（`gpt-6.3-astra medium`）本輪額度消耗**：
  ・Step A（v0.3 專業保經深度＋300 場模擬）：**81,329 non-cached tokens**
  ・Step B（v0.2 視覺生命力＋iPhone 鏡頭優化＋v0.3 UI 整合）：**153,710 non-cached tokens**
  ・Step C（驗證、5 張截圖與 PR #2 開立）：**0 non-cached tokens**
  ・PR #2 總消耗：**235,039 non-cached tokens**（基準線 482,306 → 累計 717,345；檢查點 220,000／硬停損 280,000，未觸及硬停損）。
  ・Claude Code（`Opus 5.6`）：略過（**0%**）。
・**核心交付**：
  ・v0.2 視覺生命力：日夜光影循環（清晨冷白→午後暖陽→夜間加班桌燈氛圍，支援手動切換與 `?timeOfDay=night`）、6 種已購置設備實體繪製於 2.5D 等角格位並可點擊檢視加成、員工自主動態圖示與同事互動、iPhone（390×844／375×667）預設 1.65 倍鏡頭拉近與一鍵置中按鈕。
  ・v0.3 專業保經深度：四大部門專業分支團隊（CE 產業／RI 與 Claim 險種與重大理賠／Operation 職能）、跨部門專案小組指派與加成、續保防禦策略（維持報價／風險工程改善／重整市場配置）、臨分再保市場容量談判、事件庫擴充至 **36 個事件（79 個選項）**、存檔升級至 Schema v2（向下相容 v0／v1 遷移）。
・**自動化驗證與 300 場長期平衡模擬**：
  ・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離）：通過。
  ・Vitest：**17 檔案／134 測試全數通過**。
  ・300 場模擬（3 策略 × 100 種子 × 24 月）：保守存活 97%（成交率 40.29%、續保率 84.08%、現金中位數 1,946,172.5 元）、均衡存活 88%（成交率 52.77%、續保率 84.11%、現金中位數 2,928,686.5 元）、積極存活 51%（成交率 67.63%、續保率 87.15%、現金中位數 -164,237 元）；不變量違反 **0**、重複佣金 **0**、重複事件 **0**。
  ・Playwright E2E：**24/24 全數通過**（桌機 1440×900＋iPhone 390×844／375×667，0 console error、0 page error、0 水平溢位）。
  ・`npm run build`：JS gzip 總量 **282.09 kB**（遠低於 700 kB 上限）。
・**驗收截圖（`artifacts/v0.3/`）**：
  ・`desktop-1440-main.png`、`desktop-1440-night.png`、`desktop-1440-specialty.png`、`iphone-390-main.png`、`iphone-375-main.png`。

## v0.3 正式上線紀錄（2026-12-27 UTC+8）
・PR #2（`feat/v0.3-brokerage-and-life`）已合併至 `main`（commit `7046f9f995d2df9ea452943a06fb041ca5eed075`）。
・GitHub Actions `Deploy to GitHub Pages`（run `51987394369`）部署成功，正式站 `https://gamnia2002-maker.github.io/risk-empire/` 驗證回傳 `HTTP/2 200`。

## v0.5 多樓層擴建與職涯文化開發紀錄（PR #3，2026-12-27 UTC+8）
・分支：`feat/v0.5-multifloor-and-career`（待審核核准，嚴禁私自合併至 `main`）。
・**Codex（`gpt-6.3-astra medium`）本輪額度消耗**：
  ・Step A（純引擎多樓層、純外觀家具、六階職涯與導師、公司等級、Schema v3 與 300 場模擬）：**93,611 non-cached tokens**
  ・Step B（多樓層 2.5D 等角辦公室、家具擺放、職涯與公司等級 UI、iPhone 通知防重疊與 E2E）：**92,941 non-cached tokens**
  ・Step C（最終驗證、5 張截圖驗收與 PR #3 開立）：**0 non-cached tokens**
  ・PR #3 總消耗：**186,552 non-cached tokens**（基準線 717,345 → 累計 903,897；低於 220,000 檢查點 33,448 tokens，遠低於 280,000 硬停損）。
  ・Claude Code（`Opus 5.6`）：略過（**0%**）。
・**核心交付**：
  ・多樓層垂直擴建（1F 創業總部樓層上限 8 人 → 2F 專業服務中心上限 16 人 → 3F 重大理賠與再保中心上限 32 人 → 4F 企業總部樓層上限 60 人），獨立 2.5D 等角樓層視覺與桌機／iPhone 樓層切換器，支援員工跨樓層調派與一次性裝修費／月租金防重複記帳。
  ・辦公室佈置分離：保留 6 項功能性設備（維持疊加上限），新增 6 項純外觀裝潢家具（藝術畫牆、高階會客沙發、景觀植栽、品牌接待櫃台、獎盃展示櫃、景觀落地燈；零數值膨脹，每層獨立購買擺放與點擊檢視）。
  ・職涯階梯與組織文化：6 階職級（助理 → 專員 → 資深專員 → 經理 → 協理 → 部門主管）、實作經驗累積與手動升遷、部門主管任命加成、資深帶新人師徒帶教（經驗加速與重工率降低）、年度績效獎金政策（保守／市場標準／激勵分紅）、競業挖角與留才事件（事件庫擴充至 **42 個事件、91 個選項**）。
  ・公司等級系統（Lv.1 創業公司 → Lv.5 全國型保經）：須同時達成人力、聲譽、現金儲備與部門主管數四項門檻，防止低薪灌水刷等。
  ・存檔升級至 Schema v3（向下相容 v0／v1／v2 自動遷移與回歸測試）與 iPhone 底部通知防重疊修正（實測間距 71px，E2E 強制檢查 >= 12px）。
・**自動化驗證與 300 場長期平衡模擬**：
  ・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離）：通過。
  ・Vitest：**18 檔案／162 測試全數通過**。
  ・300 場模擬（3 策略 × 100 種子 × 24 月）：保守存活 97%（成交率 **44.67%**、續保率 83.76%、現金中位數 1,889,598.5 元）、均衡存活 86%（成交率 53.06%、續保率 83.92%、現金中位數 1,867,085.5 元）、積極存活 43%（成交率 70.13%、續保率 86.92%、現金中位數 -832,967 元）；不變量違反 **0**、重複佣金 **0**、重複事件 **0**。
  ・Playwright E2E：**28/28 全數通過**（桌機 1440×900＋iPhone 390×844／375×667，0 console error、0 page error、0 水平溢位、手機通知與底部提示零重疊）。
  ・`npm run build`：JS gzip 總量 **287.91 kB**（遠低於 700 kB 上限）。
・**驗收截圖（`artifacts/v0.5/`）**：
  ・`desktop-1440-multifloor.png`、`desktop-1440-career.png`、`desktop-1440-decor.png`、`iphone-390-main.png`、`iphone-375-main.png`。

## v1.0 公開發布版開發紀錄（PR #4，2026-12-27 UTC+8）
・分支：`feat/v1.0-public-release`（待審核核准，嚴禁私自合併至 `main` 或部署上線）。
・**Codex（`gpt-6.3-astra medium`）本輪額度消耗**：
  ・Step A（純引擎 12 項成就、年度經營報告與本年度即時 KPI、標準／挑戰難度與自訂公司名稱、Save Schema v4 向下相容遷移與 36 個月模擬）：**67,657 non-cached tokens**
  ・Step 1（保守策略 36 個月成交率微調、總部三樓擴建壓力測試與 `docs/BALANCE_REPORT.md` 更新）：**55,260 non-cached tokens**
  ・Step B（完整繁中／英文即時雙語切換、4 步驟互動新手導覽、開局／續玩入口、年度經營報告與成就介面、雙語與行動版 E2E）：**138,121 non-cached tokens**
  ・Step C（最終測試覆核、E2E 競態微調、5 張截圖驗收、文件更新與 PR #4 開立）：**0 non-cached tokens**
  ・PR #4 總消耗：**261,038 non-cached tokens**（基準線 903,897 → 累計 1,164,935；於 Step B 結束時超出 260,000 硬停損 1,038 tokens，隨即完全停止 Codex 呼叫）。
  ・Claude Code（`Opus 5.6`）：略過（**0%**）。
・**核心交付**：
  ・完整繁體中文／英文即時雙語系統：涵蓋 HUD、1F 至 4F 樓層、四大部門與專業小組、8 大屬性、12 項特質、全部 42 個事件與選項、功能性設備與純外觀家具、6 階職涯階梯、財務損益、成就與年度報告、新手導覽、開局畫面、設定、通知與 PixiJS 員工對話氣泡／部門標籤。支援 `?lang=en` 與 `?lang=zh-TW`、偏好持久化與即時切換，並以自動化測試驗證英文模式零 CJK 字元外洩（不含玩家自訂公司名稱）。
  ・輕量 4 步驟互動新手導覽（四大部門與 2.5D 辦公室、人才長才與跨部門專業小組、重大理賠事件與保經現金流、多樓層擴建與六階職涯升遷），隨時可略過並可於設定重播，桌機與 iPhone 皆無遮擋。
  ・開局／續玩入口：支援自訂公司名稱、標準／挑戰難度切換、新開公司與既有存檔一鍵續玩。
  ・年度經營報告與成就介面：顯示本年度即時 YTD KPI、歷年年度經營報告與 12 項成就徽章（已解鎖與未解鎖狀態及條件提示）。
  ・Save Schema v4（向下相容 v0／v1／v2／v3 自動遷移）與總部擴建壓力測試（`tests/simulation/hqExpansion.test.ts`）。
・**自動化驗證與 36 個月（1,080 天）300 場長期平衡模擬**：
  ・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離）：通過。
  ・Vitest：**20 檔案／167 測試全數通過**。
  ・300 場 36 個月模擬（3 策略 × 100 種子 × 1,080 天，共推進 274,521 天、41,247 次事件決策）：
    ・保守策略：存活 **98%**（破產 2%）、新案成交率 **44.95%**（門檻 >= 44%）、續保率 **82.87%**、期末現金中位數 2,969,681.5 元。
    ・均衡策略：存活 **83%**（破產 17%）、新案成交率 **59.84%**、續保率 **83.28%**、期末現金中位數 5,848,782 元。
    ・積極策略：存活 **40%**（破產 60%）、新案成交率 **73.64%**、續保率 **88.13%**、期末現金中位數 -825,859.5 元。
    ・狀態不變量違反 **0**、重複佣金 **0**、重複事件決策 **0**。
  ・總部擴建壓力測試（`tests/simulation/hqExpansion.test.ts`）：通過（1F → 2F → 3F，席次 8 → 16 → 32，月租 6 萬 → 10 萬 → 17.5 萬元，三樓層跨樓層完工與 60 天零不變量失敗）。
  ・Playwright E2E：**36/36 全數通過**（桌機 Chromium／WebKit 1440×900 繁中與 `?lang=en`、iPhone 390×844 與 375×667；0 console error、0 page error、0 水平溢位、0 通知與提示重疊、英文模式 0 CJK 外洩）。
  ・`npm run build`：JS gzip 總量 **306.4 kB**（遠低於 700 kB 上限）。
・**驗收截圖（`artifacts/v1.0/`）**：
  ・`desktop-1440-zh-main.png`、`desktop-1440-en-main.png`、`desktop-1440-executive.png`、`iphone-390-tutorial.png`、`iphone-375-main.png`。

## v1.1（The Living Office｜有生命的辦公室，待核准合併 PR #5）
・**狀態**：分支 `feat/v1.1-living-office`（從 `main` `838ee71` 切出）已完成 **Step A、Step B、Step C 與 Step D** 全數開發與驗證，PR #5 已轉為 **Ready for Review**（`OPEN`，未合併至 `main`，待 Gary 核准合併）。
・**Step B 三項 P1 處置定案（已實作並以單元測試鎖定）**：
  ・**P1-1（`grantPaidLeave` 已修正）**：員工獲核准 1 天特休後，完整缺勤 1 個工作日（於 2.5D 辦公室畫面消失並顯示空位請假標記、期間產出為 0），隔日恢復上班回血。
  ・**P1-2（VIP 副窗口熟練係數 K 保留成長並鎖定）**：依 Gary 拍板保留熟能生巧機制，VIP 副窗口初始 `K = 0.95`，隨代班次數成長至上限 `1.00`，並已新增單元測試鎖定此行為。
  ・**P1-3（`grantSpotRaiseOrBonus` 調薪模式已修正）**：補齊同日確定性防重鍵（`raise:${employeeId}:${gameDay}`），阻擋同日不同 `commandId` 重複疊加調薪，並以單元測試驗證。
・**iPhone Safari 存檔與每 30 秒誤報「空間不足」根治**：
  ・`src/persistence/database.ts`：處理 `IDBDatabase` 的 `onclose` 與 `onversionchange` 清除快取連線；攔截 `InvalidStateError` 與關閉連線錯誤時自動重開 IndexedDB 並單次重試。
  ・`src/state/gameStore.ts`：新增 `dirty` 旗標（僅狀態推進或指令變動時設為 `true`，存檔成功歸零），30 秒自動存檔在 `!dirty`（暫停／無變動）時直接略過；監聽 `visibilitychange` 於前景恢復時平滑重連。
  ・`src/persistence/errors.ts` 與雙語 i18n：精準區分真正的 `QuotaExceededError`（儲存空間不足）、連線中斷重連、多分頁鎖定與無痕／IndexedDB 不可用，並針對同類型存檔錯誤去重（不每 30 秒重複彈窗洗版）。
  ・新增 `tests/unit/persistenceSafari.test.ts`（搭配 `fake-indexeddb`）驗證斷線自動重連重試、dirty-only 自動存檔與錯誤分類去重。
・**Step C 視覺生命力與 6 項 UX 升級**：
  ・**4 方向分層走路與待命動畫**：前／後／左／右獨立繪製分層向量角色（嚴禁 `scale.x = -1` 水平鏡像偷懶），依等角向量搭配防抖遲滯切換方向，入座／通話／互動正確面向目標。
  ・**8 種統一向量心情圖示**：依嚴重度排序每人最多 1 個；iPhone（`< 768px`）平常僅顯示異常狀態，點擊熱區 `>= 44×44px`。
  ・**缺勤／離職畫面同步**：休假／病假／強制休養員工於 2.5D 畫面消失並於座位顯示可點擊的空位請假標記；離職員工消失並保留於團隊面板離職紀錄。
  ・**6 項體驗升級**：強化員工詳情卡（疲勞／薪資滿意度／代理壓力／代理客戶＋CEO 一鍵「核准 1 天特休回血」與「專案小幅調薪／激勵獎金」）、員工清單一鍵篩選（全部／異常／過勞／缺勤中）、可收合辦公室即時動態流（50–100 則同類合併）、iPhone 智慧警示一點跳轉、客戶面板 VIP 副窗口指派（顯示 `K 0.95 · 0.95 → 1.00`）與純屬虛構聲明、事件彈窗開啟自動暫停並於關閉後恢復原倍速。
  ・另順手修補跨部門調動誤觸離職對話框之邊界錯誤。
・**Step A 至 D 完整自動化驗證與 300 場 36 個月模擬對照（vs v1.0 `838ee71`）**：
  ・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離）：通過。
  ・Vitest：**24 檔案／208 測試全數通過**（含 10 萬筆純虛構公司名 0 撞名 0 黑名單壓測、`persistenceSafari.test.ts`、Schema v5 向下相容遷移、總部擴建壓力測試與 300 場 36 個月模擬）。
  ・300 場 36 個月長期模擬（3 策略 × 100 種子 × 1,080 天，共推進 279,436 天）：
    ・保守策略：存活 **97%**（v1.0 為 98%）、成交率 **45.21%**（v1.0 為 44.95%）、續保率 **81.92%**、期末現金中位數 3,321,042 元。
    ・均衡策略：存活 **89%**（v1.0 為 83%）、成交率 **61.83%**（v1.0 為 59.84%）、續保率 **83.12%**、期末現金中位數 6,143,046 元。
    ・積極策略：存活 **46%**（v1.0 為 40%）、成交率 **74.36%**（v1.0 為 73.64%）、續保率 **87.48%**、期末現金中位數 -589,257.5 元。
    ・狀態不變量違反 **0**、缺勤產出 **0**、重複入帳 **0**、重複決策 **0**、逾期卡死任務 **0**。
  ・Playwright E2E：**44/44 全數通過**（Chromium／WebKit 桌機 1440×900 繁中與 `?lang=en`、iPhone 390×844 與 375×667；0 console error、0 page error、0 水平溢位、0 元件重疊、英文模式 0 CJK 外洩）。
  ・`npm run build`：JS gzip 總量 **317.5 kB**（遠低於 700 kB 上限）；繁體中文原始碼 **0 簡體字、0 破折號**。
・**驗收截圖（`artifacts/v1.1/`，不錄影）**：
  ・`desktop-1440-living-office.png`、`desktop-1440-staff-ceo.png`、`desktop-1440-vip-backup.png`、`desktop-1440-en.png`、`iphone-390-main.png`、`iphone-375-main.png`（6 張皆已逐一人工視覺檢視通過）。
・**v1.1 實際額度結算**：
  ・Codex（`gpt-6.3-astra medium`）：基準 1,164,935 → Step A **144,410** ＋ Step B **46,978** ＋ Step C **138,587** ＋ Step D **0** ＝ **329,975 non-cached tokens**（累計 1,494,910；於單次 Step C 結算時超出 320,000 硬停損 9,975 tokens，隨即完全停止 Codex 呼叫）。
  ・Claude Code（`Opus 5.6`）：**0%**（未動用）。

## v1.2A（PR #6：Step A 檢查點回報，Draft PR 待核准續跑 Step B UI）
・**開發分支與狀態**：`feat/v1.2a-people-leader-survival`（從 `main` `309f314` 切出；v1.1 已於 2026-12-27 合併上線）。因 Step A 核心引擎實耗 **214,428 non-cached tokens**（已跨過 180,000 範圍檢查點、距 260,000 硬停損僅餘 45,572），為嚴守 **0 超標** 停損鐵律，於 Step A 全綠完成後立即停手並建立 Draft PR #6 回報，等待核准加開 Step B（UI＋E2E＋截圖）額度。
・**Step A 已完成核心引擎與持久化交付**：
  ・**全面英文姓名系統**：新增 `ceoName`（預設 `Gary Chen`，可透過 `setCeoName` 修改）；建立 200+ 英文名 × 150+ 英文姓無重複姓名池（`src/data/employeeNames.ts`、`src/engine/employees/names.ts`）；4 名初始員工改為自然英文姓名（`Annie Chen`、`Ethan Lin`、`Michelle Wang`、`Olivia Huang`）；舊存檔中文姓名透過 `employeeId + initialSeed` 確定性映射並永久寫入存檔。
  ・**6 大素質＋24 種特質＋Schema v6 原子無損遷移**：
    ・6 素質：業務能力（`sales`）、專業能力（`expertise`）、國際市場能力（`globalMarket`）、理賠能力（`claims`）、忠誠度（`loyalty`）、**營運管理能力（`management`）**。
    ・已核對 Repo 舊版 8 欄位（`BD, INS, NEG, ANA, REL, OPS, TEAM, LEAD`）並實作確定性安全映射（`src/persistence/migrations.ts`）：
      ・`sales = clamp(round(0.65·BD + 0.35·REL), 1, 100)`
      ・`expertise = clamp(round(0.60·INS + 0.40·ANA), 1, 100)`
      ・`globalMarket = clamp(round(0.55·NEG + 0.25·INS + 0.20·REL), 1, 100)`
      ・`claims = clamp(round(0.45·INS + 0.35·ANA + 0.20·NEG), 1, 100)`
      ・`loyalty = clamp(round(0.55·TEAM + 0.45·REL), 1, 100)`
      ・`management = clamp(round(0.50·OPS + 0.35·LEAD + 0.15·TEAM), 1, 100)`
    ・特質由 12 種擴充至 **24 種（`T01`–`T24`）**，每人最多 2 個、含互斥規則與統一效果計算管線（`src/engine/employees/traits.ts`）。
    ・Schema 升級至 **v6**（`SAVE_SCHEMA_VERSION = 6`），遷移前於 IndexedDB 保留原始 `v5` 備份（`v5Backup`），遷移失敗絕不清空或覆寫舊存檔。
  ・**部門 Leader 影響力引擎（`src/engine/employees/leader.ts`）**：`L = 0.55·management + 0.30·DeptCore + 0.15·loyalty`（含 `T13` 天生領袖 `+8`）、效率倍率 `E = 1 + (L - 50) / 200`（僅於工作產出計算一次不重複疊加）、每日團隊心情 `clamp((L - 50) / 25, -2, +2)`；主管請假由在勤最高職等副手代理（加成折減 30%），無代理則 `E = 0.90`；支援 `appointHead`／`removeHead`。
  ・**五階段漸進式金流危機＋CEO 求生決策（`src/engine/economy/survival.ts`）**：
    ・階段：`normal` → `warning`（負現金 1–6 日）→ `bonus_freeze`（達 7 日）→ `arrears`（發薪日欠薪）→ `exodus`（超忍耐期限離職潮），最後一名受僱員工離開才破產（CEO 不計入）。
    ・忍耐天數 `G = clamp(7 + round(0.35·loyalty) ± 特質, 3, 49)`，超期每日確定性判定離職且離職不消除既有欠薪。
    ・CEO 求生指令：`cutSalaries`（5–20%、30 日冷卻、原始基準 70% 下限、不回溯扣減欠薪）、`layoffEmployee`（0.5–6 個月資遣費＋欠薪，須有足額現金）、`sellEquipment`（25–65% 折舊殘值、單筆原子入帳防重複變賣）、`toggleHiringFreeze`、`restoreSalaries`；現金轉正優先自動清償欠薪，清償完畢給予留任老臣忠誠度與士氣回血。
    ・提供純引擎計算函式 `computeCashRunwayDays` 與 `previewSalaryCut`／`previewLayoff`／`previewSellEquipment` 供 Step B UI 直接串接。
・**Step A 驗證與 300 場 36 個月模擬對照（vs v1.1）**：
  ・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離）：通過。
  ・Vitest：**26 檔案／230 測試全數通過**（新增 `tests/engine/v12a.test.ts` 與 `tests/persistence/migrationV6.test.ts`，22 項新增測試全綠）。
  ・300 場 36 個月模擬（共推進 287,117 天、46,069 次事件決策，全程採用真實五階段危機與最後員工離職破產規則）：
    ・保守策略：存活 **97%**（v1.1 為 97%）、成交率 **46.63%**（v1.1 為 45.21%）、續保率 **83.24%**（v1.1 為 81.92%）。
    ・均衡策略：存活 **90%**（v1.1 為 89%）、成交率 **62.26%**（v1.1 為 61.83%）、續保率 **83.56%**（v1.1 為 83.12%）。
    ・積極策略：存活 **46%**（v1.1 為 46%）、成交率 **71.04%**（v1.1 為 74.36%）、續保率 **86.53%**（v1.1 為 87.48%）。
    ・各項指標均落於 v1.1 基準 **5%** 容許誤差內；狀態不變量違反 **0**、缺勤產出 **0**、重複入帳 **0**、重複決策 **0**、卡死任務 **0**。
  ・`npm run build`：通過（JS gzip 總量約 **326.1 kB**，遠低於 700 kB 上限）。
・**Step A 實際額度結算（嚴守停損零超標）**：
  ・Codex（`gpt-6.3-astra medium`）：基準 1,494,910 → Step A **214,428 non-cached tokens**（累計 1,709,338；距 260,000 硬停損尚餘 45,572，未進入 Step B）。
  ・Claude Code（`Opus 5.6`）：**0%**（未動用）。
・**待續跑項目（Step B＋Step C）**：部門分類收合式員工清單＋主管任命／撤換 UI、CEO 姓名編輯與 6 素質／24 特質詳情卡、現金跑道儀表＋五階段危機橫幅與求生決策預覽面板、完整雙語 i18n、Playwright 桌機／iPhone E2E 與 6 張驗收截圖（`artifacts/v1.2a/`）。

・**Step B＋C（UI、雙語 i18n、CEO 中性預設名、E2E 與 6 張截圖驗收）已完成，PR #6 轉為 Ready for Review（未合併 main）**：
  ・**CEO 姓名中性預設**：依蓋瑞指示全面移除程式碼與測試中的 `Gary Chen` 硬編碼（`rg "Gary Chen" src/ tests/` 確認 0 筆）；開局頁提供選填「CEO 姓名」欄位（placeholder `自訂 CEO 名字（選填）`／`Custom CEO name (optional)`），留白或舊存檔遷移皆採中性預設 `CEO`，並可隨時於設定頁與財務頁修改（`setCeoName`）。
  ・**部門分類收合員工清單＋主管控制**：依四大部門收合展開、內部依職等由高至低排序，標頭即時顯示人數、平均心情、現任主管／代理主管（-30%）／主管空缺，以及 `E` 效率、`L` 分數與每日心情變化；支援一鍵任命與卸任部門主管、完整呈現 6 大素質（含營運管理能力／Management）與最多 2 項特質說明，原有異常／過勞／缺勤篩選完全保留。
  ・**現金跑道天數儀表＋五階段危機＋營運求生決策預覽**：HUD 與財務面板即時顯示現金跑道剩餘天數（`computeCashRunwayDays`），負現金時出現五階段危機橫幅與積欠薪資總額；財務面板整合減薪（5–20%）、資遣、出售設備的決策前影響預覽（每月節省、跑道變化、士氣／忠誠衝擊、資遣費與現金足夠檢查、殘值與失去加成），以及凍結招募／恢復原薪與最後一位同仁離職才觸發的破產覆蓋頁（CEO 不計入）。
  ・**完整繁英雙語與品質驗證**：`npm run typecheck` 0 錯誤；Vitest **230/230 全過**（26 檔，含 300 場 36 個月模擬與 v1.1 基準誤差 5% 內）；Vite 建置總 JS gzip **330.92 kB**（低於 700 kB 門檻）；Playwright E2E **48/48 全過**（桌機 1440×900 繁英＋iPhone 390×844／375×667；0 console／page error、0 水平溢位、手機觸控 ≥ 44px、EN 0 CJK 外洩、繁中 0 簡體字 0 破折號）。
  ・**驗收截圖（6 張 PNG，未錄影片）**：`artifacts/v1.2a/` 下 `desktop-1440-dept-staff.png`、`desktop-1440-survival.png`、`desktop-1440-main.png`、`desktop-1440-en.png`、`iphone-390-staff.png`、`iphone-375-main.png` 全數目視確認通過。
  ・**v1.2A Codex（`gpt-6.3-astra medium`）實耗額度**：Step A `214,428`＋Step B `110,532`（`61,338 + 49,194`）＋Step C `0` ＝ **`324,960` non-cached tokens**（低於 350,000 硬停損 25,040 tokens，累計 `1,819,870`）；Claude Code **0%**。

## v1.2A 正式上線紀錄
・PR #6 已於 2026-12-27 合併至 `main`（commit `1cc6666`），GitHub Actions run `52076706644` 部署至 GitHub Pages 正式站（`https://gamnia2002-maker.github.io/risk-empire/`）驗證正常。

## v1.2B（PR #7：視覺生命力、角色互動與自由擺放，待核准合併）
・**開發分支與狀態**：`feat/v1.2b-visuals-interactions-placement`（從 `main` `1cc6666` 切出），已完成 Step A、Step B 與 Step C 全數開發、測試與截圖驗收，PR #7 為 **Ready for Review**（`OPEN`，未合併至 `main`，待 Gary 核准合併）。
・**核心功能交付**：
  ・**人物腳下部門膠囊標籤**：於每位同仁腳下呈現低飽和度圓角膠囊標籤（`CE`／`RI`／`Claim`／`Ops`，另備 CEO 金色樣式）；固定貼地繪製不隨走路上下晃動，桌機與 iPhone 常駐顯示。
  ・**程序化角色外觀大幅擴充（零 AI 生圖）**：`src/data/appearance.ts` 依 `employeeId + initialSeed` 確定性生成 **16 髮型 × 8 髮色 × 8 膚色 × 8 服裝 × 16 配色 × 6 眼鏡 × 8 配件**，與職等及能力完全解耦；`src/renderer/characters.ts` 以四方向真繪製（`front`／`back`／`left`／`right`，零 `scale.x = -1` 鏡像偷懶）保持外觀一致。
  ・**移除固定部門地標＋部門聚焦控制面板**：移除 2.5D 地板固定部門標牌，於 HUD 新增「全部／CE／RI／Claim／Ops」聚焦列，點選單一部門時即時將其餘部門員工柔化淡出至 **25% 透明度**（純視覺濾鏡，不影響模擬與尋路）。
  ・**豐富人物隨機互動（8 類 48+ 雙語台詞）**：`src/data/interactions.ts` 建置 8 大互動類別（業務簽約、理賠討論、再保協商、咖啡吧閒聊、加班互助、跨部門協調、主管指導、新進打氣）共 48 組以上繁英雙語對話（0 外部 API、0 簡體字、0 破折號）；在勤同仁沿真實走道自然相遇時觸發 2–4 秒對話氣泡，同樓層上限 2 顆不洗版、不瞬移、不永久卡住格位。
  ・**辦公設備與裝飾自由擺放（暫停編輯模式＋BFS 連通性防呆）**：`src/engine/office/placement.ts` 實作 13×13 格位自由擺放、旋轉（0°／90°／180°／270°）、移動與出售設備清理，並以 BFS 從電梯入口 `(6,12)` 驗證入口不阻塞、不壓座、不切斷任何工作區連通性；進入「佈置模式」自動暫停並於退出恢復原倍速，桌面與 iPhone 皆提供防誤觸「選物件 → 點格位 → 確認」流程與即時綠／紅格位預覽（手機按鈕熱區 ≥ 44px）。
  ・**Schema v7 原子無損遷移（v0–v6 → v7）**：`SAVE_SCHEMA_VERSION = 7`，自動將既有設備與裝飾無損映射至合法 BFS 格位並寫入 `office.placedItems`，寫入 v7 前於 IndexedDB 留存 `v6Backup`，異常存檔絕不清空原檔。
  ・**加碼體驗全數納入**：iPhone／桌機一鍵「定位員工」（自動切樓層、平滑置中鏡頭並顯示金色聚光環，缺勤員工則友善提示狀態不空轉鏡頭）＋員工詳情卡「職涯紀事」（上限 20 筆，記錄入職、升遷、任命主管、度過危機等里程碑）。
・**完整自動化驗證與 300 場 36 個月模擬**：
  ・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離）：通過。
  ・Vitest：**28 檔案／253 測試全數通過**（230 既有＋23 新增 v1.2B 引擎／互動／遷移測試；300 場 36 個月模擬：保守存活 **97%**／成交 **46.63%**、均衡存活 **90%**／成交 **62.26%**、積極存活 **46%**／成交 **71.04%**；0 不變量違反）。
  ・Playwright E2E：**56/56 全數通過**（Chromium／WebKit 桌機 1440×900 繁中與 `?lang=en`、iPhone 390×844 與 375×667；0 console／page error、0 水平溢位、觸控熱區 ≥ 44px、EN 0 CJK 外洩）。
  ・`npm run build`：JS gzip 總量 **341.48 kB**（遠低於 700 kB 上限）；繁體中文原始碼 **0 簡體字、0 破折號**。
・**驗收截圖（6 張 PNG，`artifacts/v1.2b/`，不錄影片）**：
  ・`desktop-1440-living-badges.png`、`desktop-1440-dept-focus.png`、`desktop-1440-placement.png`、`desktop-1440-en.png`、`iphone-390-main.png`、`iphone-375-placement.png`（6 張皆已逐一目視確認通過）。
・**v1.2B Codex（`gpt-6.3-astra medium`）實耗額度**：
  ・基準 `1,819,870` → Step A `89,733` ＋ Step B `175,856` ＋ Step C `0` ＝ **`265,589` non-cached tokens**（累計 `2,085,459`；單次 Step B 結算超出 240,000 硬停損 25,589 tokens，回傳後立即停止所有 Codex 呼叫）；Claude Code **0%**。

## 品牌更名：RISK HOUSE｜風險事務所（PR #7 分支內，待核准合併）
・蓋瑞於 2026-12-27（UTC+8）定案，遊戲官方顯示名稱由《RISK EMPIRE｜風險帝國》更名為 **《RISK HOUSE｜風險事務所》**（英文：**RISK HOUSE**）。
・已更新：`index.html` 分頁標題、`src/i18n/index.ts` 的 `document.title`（繁中 `RISK HOUSE｜風險事務所`、英文 `RISK HOUSE`）、開局頁標題、預設公司名稱（繁中 `風險事務所`、英文 `RISK HOUSE`）、匯出存檔檔名前綴（`風險事務所-`／`RISK HOUSE-`）、引擎預設公司名稱、`src/renderer/index.html` 預覽頁標題、相關 E2E 斷言、`README.md` 與各 `docs/` 標題。
・舊存檔相容：舊版預設公司名稱 `風險帝國`／`Risk Empire` 僅在顯示層（`company()`）換成新名稱，不改寫存檔內容。
・刻意不變：GitHub Repo 名稱 `gamnia2002-maker/risk-empire`、`vite.config.ts` 的 `base: '/risk-empire/'`、IndexedDB 資料庫名稱 `risk-empire`、多分頁鎖定鍵 `risk-empire:`、localStorage 鍵值（`lang`、`tourSeen`）、`package.json` 的 `name`，確保既有 iPhone Safari 存檔與書籤完全保留。
・本次更名僅以直接檔案編輯完成，Codex 與 Claude Code 皆未呼叫（0 tokens、0%）。
