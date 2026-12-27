# PROJECT_NOTES.md：RISK EMPIRE｜風險帝國

最後更新：2026-12-27（UTC+8）
當前分支：`main`
狀態：v0.1 MVP（PR #1）已核准合併至 `main` 並部署至 GitHub Pages（`https://gamnia2002-maker.github.io/risk-empire/`）

## 1. 專案定位與不可違背鐵律
・遊戲名稱：《RISK EMPIRE｜風險帝國》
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

## v1.1（The Living Office｜有生命的辦公室，開發中／檢查點暫停）
・**狀態**：分支 `feat/v1.1-living-office`（從 `main` `838ee71` 切出）已完成 **Step A（核心引擎、純虛構雙語公司名、缺勤與自動暫代引擎、Schema v5、300 場模擬）** 與 **Step B（獨立唯讀 Codex 靜態覆核）**，已達 170,000 non-cached tokens 檢查點（實際 **191,388**，低於 220,000 硬停損 28,612 tokens），依規範於 Step C 開工前暫停並建立 Draft PR #5 等待核准加開 Step C 額度。
・**Step A 已交付內容（commit `cd03eea`）**：
  ・純虛構雙語客戶公司名稱系統：自建 84+ 品牌詞根與 42+ 產業識別詞根（繁英同源對應）、5 層真實企業黑名單與近似名防呆、獨立衍生隨機種子（不消耗核心 RNG）、首次生成後永久鎖定；**100,000 筆壓力測試 0 黑名單命中、0 撞名、0 繁英錯配**。
  ・員工出勤狀態機與自動暫代引擎：分離 `employmentStatus`（在職／離職，離職保留歷史名冊不刪帳務）與 `attendanceStatus`（正常／年假／病假／強制休養）；嚴守 **0 缺勤產出**；支援 VIP 備援窗口（K=0.95）、同組同專長（0.90）、同組異專長（0.75）、跨組適任協調（0.55）與熟練度成長、代班壓力／疲勞公式與每日單次結算、6 種新事件（日常自動進動態流、管理決策才開彈窗）。
  ・CEO 救火與管理指令：`grantPaidLeave`（一鍵核准特休）、`grantSpotRaiseOrBonus`（專案調薪／激勵獎金，獎金採唯一 `transactionKey` 防重複入帳）、`assignBackupContact`（VIP 副窗口）、`reassignClientOwner`，並新增可合併去重之雙語 `recentOfficeActivities`（上限 80 筆）與 `pendingServiceRequests`。
  ・情緒推導純函式（`deriveEmployeeMood`，8 階優先序）與 **Save Schema v5**（向下相容 v0／v1／v2／v3／v4 無損遷移、0 新增帳務、重複遷移冪等）。
・**Step A 自動化驗證與 300 場 36 個月模擬對照（vs v1.0 基準 `838ee71`）**：
  ・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離）：通過。
  ・Vitest：**23 檔案／200 測試全數通過**（含 10 萬筆公司名壓測、14 項缺勤暫代場景、Schema v5 遷移與總部擴建壓力測試）。
  ・300 場 36 個月模擬（共推進 279,436 天、42,039 次事件決策）：
    ・保守策略：存活 **97%**（v1.0 為 98%）、成交率 **45.21%**（v1.0 為 44.95%）、續保率 **81.92%**（v1.0 為 82.87%）、期末現金中位數 3,321,042 元。
    ・均衡策略：存活 **89%**（v1.0 為 83%）、成交率 **61.83%**（v1.0 為 59.84%）、續保率 **83.12%**（v1.0 為 83.28%）、期末現金中位數 6,143,046 元。
    ・積極策略：存活 **46%**（v1.0 為 40%）、成交率 **74.36%**（v1.0 為 73.64%）、續保率 **87.48%**（v1.0 為 88.13%）、期末現金中位數 -589,257.5 元。
    ・不變量失敗 **0**、缺勤期間產出 **0**、重複入帳 **0**、重複決策 **0**、逾期卡死等待任務 **0**。
・**Step B 獨立唯讀 Codex 覆核結果（commit `cd03eea`）**：
  ・結論：**0 P0、3 P1、2 P2**（純引擎隔離 PASS；虛構公司名與 Schema v5 遷移 PASS）。
  ・待於 Step C 開頭一併修補之 3 項 P1：1) `grantPaidLeave` 特休到期日於次日產能前即解鎖，須確保實際休滿 1 個工作日；2) VIP 備援窗口 K 值可隨熟練度升至 1.00，須確認固定 0.95 或依規格開放上限；3) `grantSpotRaiseOrBonus` 調薪模式缺少當日 `transactionKey` 防同日重複疊加調薪。
・**v1.1 額度結算（截至檢查點）**：
  ・Codex（`gpt-6.3-astra medium`）：基準 1,164,935 → Step A **144,410** ＋ Step B **46,978** ＝ **191,388 non-cached tokens**（累計 1,356,323；未觸及 220,000 硬停損）。
  ・Claude Code：0%（未動用）。
・**待核准下一階段（Step C＋Step D）**：補齊 3 項 P1 微調、4 方向分層走路動畫（無鏡像偷懶）、8 種統一向量心情圖示、缺勤消失與空位標記、ChatGPT＋夥計 6 項 UX 升級、繁英雙語 E2E 與 6 張桌機／iPhone 驗收截圖。
