# RISK EMPIRE｜風險帝國 — Codex 開發與 Claude Code 審查指令

第三份文件：Codex 開發與 Claude Code 審查指令

建議儲存位置：docs/IMPLEMENTATION_PLAN.md

3.1 技術架構鎖定

模組

	

技術

前端管理介面

	

React＋TypeScript

建置工具

	

Vite

等角場景

	

PixiJS

UI 狀態管理

	

Zustand

核心模擬

	

純 TypeScript

本機持久化

	

IndexedDB

單元與整合測試

	

Vitest

瀏覽器測試

	

Playwright

靜態部署

	

GitHub Pages

版本管理

	

GitHub＋獨立 worktree

套件版本由 Codex 在階段 A 檢查實際相容性後鎖定，必須提交 lockfile。

不得自行引入 Three.js、伺服器資料庫、生成式 AI API、多人連線或其他未核准技術。

核心模擬引擎是唯一權威遊戲狀態來源。Zustand 僅負責 UI 狀態、指令橋接及遊戲快照，不得另外維護第二套財務或員工資料。

3.2 建議目錄結構
Plain text
risk-empire/
  PROJECT_NOTES.md
  README.md
  package.json
  package-lock.json
  vite.config.ts
  tsconfig.json
  vitest.config.ts
  playwright.config.ts

  docs/
    GDD.md
    BALANCE.md
    IMPLEMENTATION_PLAN.md
    ARCHITECTURE.md
    SAVE_SCHEMA.md
    TEST_MATRIX.md
    REVIEW_REPORT.md
    BALANCE_REPORT.md
    RELEASE_CHECKLIST.md

  src/
    engine/
      types.ts
      simulation.ts
      clock.ts
      rng.ts
      commands.ts
      invariants.ts
      economy/
        ledger.ts
        receivables.ts
        payroll.ts
      employees/
        attributes.ts
        traits.ts
        productivity.ts
        recruitment.ts
      departments/
        ce.ts
        ri.ts
        claim.ts
        operation.ts
      clients/
        acquisition.ts
        renewal.ts
        policies.ts
      tasks/
        scheduler.ts
        taskMachine.ts
      events/
        eventEngine.ts
        eventResolver.ts
      progression/
        unlocks.ts
        equipment.ts

    data/
      balance.ts
      industries.ts
      employees.ts
      traits.ts
      equipment.ts
      events.ts
      dialogues.ts

    persistence/
      database.ts
      saveManager.ts
      migrations.ts
      validation.ts

    rendering/
      office/
      characters/
      furniture/
      pathfinding/
      animations/

    state/
      gameStore.ts
      uiStore.ts

    ui/
      dashboard/
      recruitment/
      clients/
      departments/
      events/
      finance/
      office/
      settings/

    i18n/
      zh-TW.ts

  tests/
    unit/
    integration/
    simulation/
    e2e/

  public/
    assets/

  .github/
    workflows/
      ci.yml
      deploy.yml

允許依實際架構合理調整檔名，但不得刪除必要模組或文件。所有調整須記錄於 PROJECT_NOTES.md。

3.3 階段 A 至 F 開發規格
開發額度配置
Codex non-cached tokens，均為估算

A

架構與規格

20,000

B

核心模擬引擎

45,000

C

部門與事件系統

35,000

D

2.5D 辦公室

40,000

E

介面與手機體驗

30,000

F

測試與發布驗收

30,000

目標總用量
200,000
硬停損上限
250,000
Phase A：專案初始化與架構契約

預估用量：20,000 tokens。

工作內容：

初始化 React、TypeScript、Vite、PixiJS。

建立核心資料模型與遊戲指令契約。

定義模擬引擎與 UI 的資料邊界。

建立隨機種子及遊戲時間規格。

建立 GitHub Actions 測試流程。

建立所有遊戲平衡參數的集中設定。

必交付檔案：

Plain text
PROJECT_NOTES.md
README.md
docs/GDD.md
docs/BALANCE.md
docs/IMPLEMENTATION_PLAN.md
docs/ARCHITECTURE.md
docs/SAVE_SCHEMA.md
src/engine/types.ts
src/engine/commands.ts
src/engine/rng.ts
src/data/balance.ts
package.json
package-lock.json
.github/workflows/ci.yml

驗收閘門：

TypeScript 型別檢查通過。

Vite 可正常建置。

Vitest 基礎測試可執行。

核心引擎不依賴 React、PixiJS 或瀏覽器 API。

資料模型足以支援後續多樓層及專業分支，但不提前實作。

Phase B：核心模擬、財務及存檔

預估用量：45,000 tokens。

工作內容：

固定時間步進。

可重現 RNG。

員工屬性、產能、士氣及疲勞。

任務佇列及優先分配。

財務 Ledger、應收款及薪資。

IndexedDB 基礎存檔及交易一致性。

必交付檔案：

Plain text
src/engine/simulation.ts
src/engine/clock.ts
src/engine/invariants.ts
src/engine/economy/ledger.ts
src/engine/economy/receivables.ts
src/engine/economy/payroll.ts
src/engine/employees/productivity.ts
src/engine/tasks/scheduler.ts
src/engine/tasks/taskMachine.ts
src/persistence/database.ts
src/persistence/saveManager.ts
tests/unit/economy.test.ts
tests/unit/productivity.test.ts
tests/unit/scheduler.test.ts
tests/integration/saveConsistency.test.ts

驗收閘門：

相同種子及指令序列產生相同核心狀態。

1 倍速與 3 倍速相同遊戲日的結果一致。

所有交易防重複測試通過。

存檔及讀檔後繼續模擬結果一致。

無 NaN、Infinity、非法機率或非法狀態。

Phase B 完成後，提交 Claude Code 第一次獨立審查。

Phase C：四大部門、客戶、徵才及事件

預估用量：35,000 tokens。

工作內容：

完整新約、續保、臨分及理賠任務流。

12 種長才及徵才市場。

24 個事件模板及事件結果處理。

四種產業、客戶規模及保單生命週期。

設備、辦公室擴建及組織解鎖。

第一輪無畫面長期模擬。

必交付檔案：

Plain text
src/engine/departments/
src/engine/clients/
src/engine/events/
src/engine/progression/
src/engine/employees/recruitment.ts
src/data/industries.ts
src/data/employees.ts
src/data/traits.ts
src/data/equipment.ts
src/data/events.ts
tests/unit/clientLifecycle.test.ts
tests/unit/traits.test.ts
tests/unit/eventResolver.test.ts
tests/unit/equipment.test.ts
tests/simulation/strategies.ts
tests/simulation/longRun.test.ts
docs/BALANCE_REPORT.md

驗收閘門：

24 種事件均可透過指定測試條件觸發。

每個事件的所有決策均具有測試。

無案件重複生成或佣金重複確認。

四大部門均具有實質經營影響。

第一輪長期模擬可執行並產生平衡報告。

Phase D：2.5D 辦公室與人物動畫

預估用量：40,000 tokens。

工作內容：

PixiJS 等角格位場景。

四部門辦公區及公共動線。

人物自主走動、工作、電話、會議及休息。

家具占用、深度排序及路徑搜尋。

對話氣泡及任務狀態顯示。

辦公室擴建及設備固定格位。

必交付檔案：

Plain text
src/rendering/office/
src/rendering/characters/
src/rendering/furniture/
src/rendering/pathfinding/
src/rendering/animations/
src/data/dialogues.ts
public/assets/
tests/unit/pathfinding.test.ts
tests/unit/officeGrid.test.ts
tests/integration/renderingBridge.test.ts

美術規格：

精品商務微縮模型風格。

深海軍藍、暖灰、胡桃木、玻璃隔間。

固定等角投影與人物比例。

以程序化向量、預渲染材質或簡化 Sprite 為主。

角色外觀可區分，不要求大量客製化素材。

不呼叫圖像生成服務。

不使用未取得授權的遊戲美術素材。

本輪不安排 Claude Code 進行美術開發，避免超出已核准的審查分工。

驗收閘門：

16 名員工可同時顯示。

員工不穿越不可通行家具。

動線找不到路徑時具有安全復原機制。

人物動畫不直接修改財務及任務進度。

停止或重建 PixiJS 場景不會重置遊戲。

Phase E：React UI 與手機遊玩體驗

預估用量：30,000 tokens。

主要介面：

頁面

	

功能

辦公室

	

主場景、人物、樓層選單

人才

	

員工資訊、徵才、能力及長才

客戶

	

商機、有效保單、續保及信任

部門

	

工作量、積案、優先任務

事件

	

決策及歷史結果

財務

	

現金、收入、支出、應收款

設定

	

遊戲速度、存檔、匯出及匯入

必交付檔案：

Plain text
src/ui/
src/state/gameStore.ts
src/state/uiStore.ts
src/i18n/zh-TW.ts
tests/e2e/navigation.spec.ts
tests/e2e/mobileControls.spec.ts
tests/e2e/recruitment.spec.ts
tests/e2e/eventDecision.spec.ts

手機 UI 規則：

使用底部導覽列。

主要觸控目標至少 44 × 44 CSS px。

支援單指拖曳及雙指縮放。

員工資訊採底部面板。

事件決策不得被 Safari 工具列遮擋。

支援安全區域 safe-area-inset。

不得禁止整個網頁的無障礙縮放。

所有核心操作不依賴滑鼠懸停。

提供降低動畫效果的設定。

桌機使用側邊資訊面板及滑鼠操作，避免將手機介面直接拉寬。

Phase F：完整測試、平衡、存檔及發布

預估用量：30,000 tokens。

工作內容：

完整 Vitest 回歸測試。

100 種子 × 24 個月長期模擬。

Playwright 桌機及手機測試。

存檔匯出、匯入、備份及遷移。

效能量測與視覺截圖。

Claude Code 第二次獨立審查。

修正阻擋發布的問題。

建立 GitHub Pages 部署流程。

必交付檔案：

Plain text
src/persistence/migrations.ts
src/persistence/validation.ts
tests/unit/
tests/integration/
tests/simulation/
tests/e2e/
docs/TEST_MATRIX.md
docs/BALANCE_REPORT.md
docs/REVIEW_REPORT.md
docs/RELEASE_CHECKLIST.md
.github/workflows/deploy.yml
PROJECT_NOTES.md

Phase F 完成不代表自動取得合併權限。須提交完整驗收結果及 PR，由 Gary 核准正式發布。

3.4 存檔規格與防呆

存檔至少包含：

Plain text
schemaVersion
gameVersion
saveId
revision
initialSeed
rngState
gameDay
company
employees
clients
policies
placements
tasks
events
ledger
receivables
equipment
office
progression
processedCommandIds
settings

存檔規則：

遊戲快照、帳務及 RNG 狀態必須具備一致性。

IndexedDB 交易必須原子化。

自動存檔每 30 秒執行一次。

招募、購買、收入確認、收款及重大決策後立即要求存檔。

存檔失敗必須通知玩家，不得假裝成功。

至少保留最近三個有效備份。

匯入前先驗證 schema、型別、數值範圍及帳務一致性。

匯入失敗不得覆蓋現有存檔。

不支援的未來版本存檔必須拒絕載入。

同一存檔不得由多個分頁同時寫入。

頁面隱藏時停止模擬，並嘗試保存目前狀態。

不得只依賴關閉頁面事件進行存檔。

多分頁管理應優先使用可用的 Web Locks API，並提供經測試的替代互斥機制。第二個分頁應提示已有遊戲執行中，而不是同時推進相同存檔。

存檔版本遷移必須有固定測試樣本，即使 v0.1 尚無正式舊版本，也應建立遷移測試用 fixture。

3.5 Vitest 必要測試矩陣

測試數量不是主要驗收標準，但下列風險必須完整覆蓋。

測試模組

	

預估案例數

時間及 RNG

	

10

員工能力與長才

	

20

疲勞、士氣及工作量

	

12

任務狀態機

	

15

財務及防重複結算

	

25

客戶、保單及續保

	

18

再保與理賠

	

12

24 種事件及決策

	

55

設備及擴建

	

12

存檔、遷移及多分頁

	

20

格位與路徑搜尋

	

12

整合及回歸

	

15

預估合計

	

226

以上數量較先前概念階段的預估提高，原因是本次正式規格已增加精確公式、24 種事件決策及帳務一致性要求。不得為追求數量而建立無實質驗證價值的測試。

核心引擎建議覆蓋率：

Statements：至少 85%。

Branches：至少 80%。

財務 Ledger、事件防重複及存檔關鍵分支：100%。

所有核心不變量測試必須通過。

3.6 長期模擬測試

正式執行規格：

Plain text
Seeds: 1 至 100
Duration: 24 game months
Days per run: 720
Strategies: conservative / balanced / aggressive
Total runs: 300
Maximum simulated days: 216,000

三種策略各執行相同的 100 個種子，方便比較策略差異。

自動玩家只能透過正式遊戲指令操作，不得直接修改現金、客戶信任、員工屬性或跳過事件。

長期模擬必須驗證：

每日帳務恆等式。

交易識別鍵唯一性。

所有數值範圍合法。

員工上限及設備容量限制。

保單與客戶狀態一致。

任務無永久卡死。

同一事件不得重複套用。

存檔與讀檔後結果一致。

破產狀態可以正常終止模擬。

相同種子與策略可以重現結果。

輸出：

Plain text
artifacts/simulation/results.json
artifacts/simulation/summary.csv
docs/BALANCE_REPORT.md

報告應列出各策略存活率、期末現金中位數、客戶數、員工數、續保率、事件數、積案量及失敗原因。

若模擬未達平衡目標，只能調整集中設定檔中的可調參數，並記錄前後差異。不得修改測試條件掩蓋問題。

3.7 Playwright 桌機及 iPhone 驗收

測試矩陣：

測試環境

	

尺寸

	

用途

Chromium 桌機

	

1440 × 900

	

主要桌機驗收

WebKit 桌機

	

1440 × 900

	

Safari 相容性

WebKit 手機

	

390 × 844

	

iPhone 主要驗收

WebKit 小螢幕

	

375 × 667

	

小尺寸相容性

必要端對端流程：

新遊戲建立及初始四名員工。

暫停、1 倍速、3 倍速。

招募及現金扣除。

新客戶完成投保。

續保任務建立及結果。

臨分再保安排。

重大理賠決策。

跨部門摩擦事件。

設備購買及重複購買阻擋。

辦公室擴建。

財務頁面及應收款。

重新整理後恢復遊戲。

JSON 匯出及匯入。

損壞存檔拒絕載入。

多分頁寫入保護。

手機場景拖曳及縮放。

底部面板與事件決策。

無水平溢出。

背景分頁暫停。

破產及重新開始。

預估建立 25 至 35 個端對端測試情境，依適用環境重複執行。

必交付截圖

桌機

1440 × 900

開局辦公室

16 人擴建辦公室

人才市場

客戶管理

重大理賠事件

財務報表

存檔管理

iPhone

390 × 844

開局辦公室

16 人擴建辦公室

人才市場

客戶管理

重大理賠事件

財務報表

存檔管理

至少 14 張主要驗收截圖，另提供 375 × 667 小螢幕關鍵操作截圖。

截圖須使用固定種子及可重現的測試存檔。

Playwright WebKit 手機模擬不得宣稱為 iPhone Safari 真機測試。若無實機，必須於發布報告明確註記。

3.8 效能驗收

指標

	

目標

桌機畫面

	

目標 60 FPS

iPhone 畫面

	

正常遊玩至少 30 FPS

最大同時顯示人物

	

16 人

初始 JS gzip

	

低於 700 KB

初始必要美術素材

	

低於 3 MB

核心每日步進 P95

	

低於 10 ms，於指定測試環境量測

連續遊玩測試

	

至少 30 分鐘

場景重建

	

不得遺留重複 ticker 或監聽器

未處理例外

	

0

關鍵操作阻擋錯誤

	

0

效能報告必須記錄測試硬體、瀏覽器、解析度及測試方法。

不得透過降低模擬精度、跳過財務結算或停用必要功能換取 FPS。

四、可直接交付 Codex 的執行指令

以下內容可直接複製給開發小幫手。

Untitled
RISK EMPIRE v0.1 MVP 開發任務

你是本專案主要開發工程師，使用 Codex gpt-6.3-astra medium。

Gary 已核准 RISK EMPIRE｜風險帝國的專案方向、v0.1 範圍及開發額度。

一、動工前

確認 GitHub Repo risk-empire 是否存在及目前狀態。

若已有專案，先讀取 PROJECT_NOTES.md，禁止覆蓋未確認的既有成果。

建立獨立開發分支 feat/v0.1-mvp 及 worktree。

將正式 GDD、BALANCE、IMPLEMENTATION_PLAN 規格保存至 docs。

建立 PROJECT_NOTES.md，記錄所有已核准決策及核心不變量。

確認技術套件相容性並鎖定版本。

二、開發要求

依 Phase A、B、C、D、E、F 順序執行，每階段通過驗收閘門後才進入下一階段。

技術使用 React、TypeScript、Vite、PixiJS、Zustand、IndexedDB、Vitest、Playwright。

核心模擬引擎必須獨立於 UI 及渲染系統。

所有財務、成功率、長才、設備、事件及工作量規則依正式規格實作。平衡參數集中管理，不得散落於 UI。

優先確保遊戲可玩性、狀態一致性及手機操作，再精修視覺。

不得引入未核准後端、付費 API、多人連線、離線收益或大型 3D 架構。

三、核心防呆

必須防止重複佣金、重複收款、重複薪資、重複事件決策及多分頁存檔衝突。

存檔、讀檔、暫停、速度切換、場景重建及背景分頁均不得破壞遊戲狀態。

保經公司不是保險公司。不得把保費全額列為營收，不得把保險人賠款列為公司支出，不得跳過必要承保及行政確認。

四、審查閘門

Phase B 完成後提交 Claude Code 第一次獨立審查。

Phase F 完成後提交 Claude Code 第二次獨立審查。

Claude Code 不得直接修改正在開發的分支。所有審查問題應記錄於 REVIEW_REPORT.md 或由遊戲專員轉交。

五、測試要求

完整執行 TypeScript 型別檢查、Vitest、Playwright 及正式建置。

執行 100 種子 × 24 個月 × 3 種經營策略的長期模擬。

不得為使測試通過而刪除、放寬或跳過測試。

交付桌機 1440 × 900、iPhone 390 × 844 及小螢幕 375 × 667 驗收截圖。

六、額度管理

模型：gpt-6.3-astra medium。

目標用量：200,000 non-cached tokens。

累計達 200,000 時停止擴增範圍，提交檢查點回報，由遊戲專員確認剩餘工作。

累計達 250,000 時強制停止，等待 Gary 核准。

未取得額外核准，不得切換 high 推理強度或自行增加額度。

七、交付要求

每階段完成後更新 PROJECT_NOTES.md，記錄實際變更、測試結果、已知問題及累計用量。

最終建立 PR，附上測試報告、平衡報告、審查報告、效能數據及截圖。

不得自行合併 main 或正式發布。

所有未完成、未測試或存在限制的功能必須如實揭露。

五、可直接交付 Claude Code 的獨立審查指令
Untitled
RISK EMPIRE v0.1 獨立核心審查任務

你是本專案獨立程式審查工程師，使用 Claude Code Opus 5.6。

本輪不負責主要功能開發、美術精修或 UI 重構。

請使用獨立 worktree，審查遊戲專員提供的固定 commit SHA，不得修改 Codex 開發中的分支。

第一次審查：Phase B

建議推理強度 medium。

重點審查：

模擬引擎是否真正獨立於 UI 與 FPS。

固定時間步進與 RNG 是否可重現。

財務 Ledger 是否存在重複結算漏洞。

應收款確認與實際收款是否正確分離。

任務狀態機是否存在非法轉換或永久卡死。

存檔是否完整保存 RNG、任務及財務狀態。

IndexedDB 寫入是否具備一致性及失敗復原能力。

多分頁是否可能造成重複寫入。

核心測試是否存在重要缺口。

第二次審查：Phase F

建議推理強度 high，但須遵守剩餘額度。

重點審查：

重複點擊、重新整理、讀檔及速度切換的交易安全。

同一保單年度佣金及續保收入的唯一性。

事件結果是否可能重新抽樣或重複套用。

設備與長才是否存在無限疊加漏洞。

長期模擬是否真實使用正式遊戲指令。

自動化測試是否被不當放寬或跳過。

損壞存檔、版本遷移及備份復原。

保經公司與保險公司角色是否混淆。

GitHub Pages 部署是否可能破壞資產路徑及存檔。

問題分級

P0：資料遺失、財務重複結算、重大狀態損壞，阻擋發布。

P1：核心玩法失效、重大平衡漏洞、存檔不一致，阻擋發布。

P2：一般功能缺陷、效能或維護問題，須修正或取得明確豁免。

P3：非阻擋性改善建議，列入後續版本。

每個問題須提供檔案位置、程式行號、重現方式、影響、修正建議及建議新增的測試。

禁止只提供抽象評論或無法重現的推測。

額度限制

第一次審查預估 3% 至 4%。

第二次審查預估 4% 至 6%。

累計達 8% 時提交檢查點回報。

累計達 12% 時強制停止。

百分比均以 Claude Code 5 小時配額為單位，實際消耗須如實記錄。

不得自行使用額外模型或擴大審查範圍。

交付

輸出 REVIEW_REPORT.md，記錄審查 commit、測試執行情況、問題清單、未驗證項目、實際用量及發布建議。

所有 P0、P1 問題修正後，必須針對修正後的 commit 重新驗證。

不得自行合併 main 或核准正式發布。

六、額度檢查點與停損回報
6.1 核准額度
Codex
gpt-6.3-astra
medium
檢查點
200,000
硬停損
250,000
non-cached tokens
Claude Code
Opus 5.6
獨立審查
檢查點
8%
硬停損
12%
5 小時配額

硬停損包含最後修正及回歸測試所需用量，不是完成開發後才開始計算。

若工具無法取得可靠的即時用量，遊戲專員應縮小單次執行批次，避免超過上限後才發現。

6.2 統一回報格式
Untitled

【RISK EMPIRE v0.1 開發進度回報】

回報類型：階段完成／額度檢查／硬停損／重大風險

目前階段：
開發工具：
模型及推理強度：
工作分支：
Worktree：
Commit SHA：

一、已完成內容
二、本階段交付檔案
三、尚未完成內容
四、測試結果
TypeScript：
Vitest：
Playwright：
長期模擬：
正式建置：

五、品質與風險
P0：
P1：
P2：
P3：
已知限制：
尚未驗證項目：

六、用量
Codex 本階段 non-cached tokens：
Codex 累計 non-cached tokens：
Claude Code 本階段 5 小時配額：
Claude Code 累計配額：
預估剩餘工作用量：

七、規格變更
是否修改已核准核心規則：
是否調整平衡參數：
變更理由及前後差異：

八、下一步
建議繼續／縮減非核心範圍／暫停／提交 Gary 核准

九、需要 Gary 決定的事項

十、PROJECT_NOTES.md 更新狀態

6.3 無須等待額度上限的立即停損條件

發生以下任一情形，遊戲專員應要求停止相關開發：

發現存檔遺失或無法恢復。

發現重複收入、收款或薪資結算。

模擬結果無法重現。

需要全面更換核心架構。

iPhone 無法正常操作核心功能。

開發工具試圖放寬或刪除既有測試。

引入未核准的付費服務。

兩個 AI 同時修改相同核心檔案。

預估剩餘工作將超出硬停損額度。

七、v0.1 最終發布驗收清單
Release Gate｜發布閘門

0 / 35

核心遊戲

四大部門均可獨立運作
新約、續保、臨分、理賠完整循環
8 項能力及 12 種長才公式正確
24 種事件及全部決策可正常執行
6 種設備成本及加成上限正確
辦公室可擴建至 16 人
三種遊戲速度正常

財務與資料安全

佣金及收款無重複結算
薪資及固定支出無重複扣款
保費及理賠金未錯列公司財務
存檔及讀檔可重現結果
JSON 匯入驗證及備份復原正常
多分頁寫入保護通過
損壞存檔不覆蓋有效存檔

測試與遊戲平衡

TypeScript 型別檢查通過
Vitest 全數通過
Playwright 全數通過
300 組長期模擬完成
平衡報告符合目標或取得核准
正式建置通過
沒有刪除或放寬測試

視覺與裝置

1440 × 900 桌機驗收
390 × 844 iPhone 尺寸驗收
375 × 667 小螢幕驗收
16 名員工場景效能驗收
人物自主行動及氣泡正常
手機拖曳及縮放正常
真機測試狀態如實揭露

發布管理

Claude Code 兩輪審查完成
P0 及 P1 問題全部關閉
P2 問題已修正或取得豁免
實際用量未超出核准額度
PROJECT_NOTES.md 已更新
PR 附完整測試及截圖
取得 Gary 正式合併核准
複製發布驗收清單
八、交付結論與執行注意事項

本次規格包已將 RISK EMPIRE 從概念設計推進至可執行的開發規格。

三份正式文件應由遊戲專員納入 Repo：

文件

	

用途

docs/GDD.md

	

核心遊戲規則及不可任意修改的設計

docs/BALANCE.md

	

初始數值、公式、事件及平衡目標

docs/IMPLEMENTATION_PLAN.md

	

開發分工、測試、額度及驗收規範

本次有幾項新增設計決策，遊戲專員應特別注意：

第一，初始資金設定為 300 萬元、12 家既有客戶及每月 410,500 元固定支出。這組數值具有經營壓力，但是否足夠公平，仍須透過長期模擬驗證。

第二，v0.1 採單一樓層及固定設備格位。雖然已核准整體多樓層視覺方向，但不提前實作完整多樓層營運，避免第一版失控。

第三，長期模擬擴充為三種策略各 100 個種子，共 300 次。這比單純驗證 100 次模擬更能發現策略失衡問題。

第四，完整事件及帳務測試的工作量高於概念階段預估。因此，200,000 tokens 應視為開發目標，而不是保證能完成全部功能的用量。若接近上限，優先縮減美術細節，不得犧牲財務、存檔及測試品質。

第五，所有公式與數值尚未經實際程式模擬、保險專業逐項審核或真機驗證。這些是正式開發基準，不是已經驗證的成品數據。

目前沒有建立 Repo、撰寫程式、推送 GitHub、生成圖片或實際消耗 Codex 與 Claude Code 開發額度。

v0.1 的成功標準不是辦公室有多漂亮，而是玩家經營完第一個遊戲年度後，會想繼續經營第二年。

只要核心循環成立，後續的精品美術、專業團隊、多樓層總部及國際保經市場，就有值得持續投資的基礎。
