# PROJECT_NOTES.md — RISK EMPIRE｜風險帝國

最後更新：2026-12-27（UTC+8）
當前分支：`feat/v0.1-mvp`
狀態：v0.1 MVP Phase A–C 完成（達 Codex 檢查點停手回報，待核准後續額度與 Claude Code 重新登入）

## 1. 專案定位與不可違背鐵律
・遊戲名稱：《RISK EMPIRE｜風險帝國》
・定位：60% 經營養成＋40% 商業產險保經專業，單人即時模擬（可暫停／1x／3x），Local-First（無後端、無登入、無付費 API）。
・視覺風格：精品商務微縮風（深海軍藍、暖灰、胡桃木、玻璃隔間），2.5D 等角俯視辦公室＋樓層切換架構（v0.1 開放 1F，預留多樓層資料模型）。
・技術棧：React＋TypeScript＋PixiJS＋Zustand＋Vite＋IndexedDB＋Vitest＋Playwright。
・保經核心原則：
  ・保經公司不自行承保，也不將客戶賠款列為自身損益。
  ・核心樂趣在人才長才配置、資源調度、重大理賠與跨部門決策，絕不做成繁瑣 ERP。
  ・核心模擬引擎（`src/engine/`）為唯一權威狀態來源，完全獨立於 React、PixiJS 與瀏覽器 API。
・發布鐵律：未經 Gary Chen 明確核准，嚴禁合併至 `main` 或部署上線至 GitHub Pages。

## 2. 已核准開發分工與額度停損
・主要開發（Phase A 至 F）：Codex（`gpt-6.3-astra`，reasoning effort `medium`）
  ・檢查點：200,000 non-cached tokens
  ・硬停損：250,000 non-cached tokens
・獨立審查（獨立 git worktree）：Claude Code（`Opus 5.6`）
  ・檢查點：8%（5 小時配額）
  ・硬停損：12%（5 小時配額）
・額度統計公式（Codex）：`non_cached_tokens = input_tokens - cached_input_tokens + output_tokens`。

## 3. v0.1 開發階段追蹤
・[x] Phase A：專案初始化與架構契約（預估 20,000 tokens）
・[x] Phase B：核心模擬、財務及存檔（預估 45,000 tokens）
・[ ] Claude Code 審查（架構、財務防重複結算、存檔一致性）
・[x] Phase C：四大部門、客戶、徵才、24 事件及長期模擬（預估 35,000 tokens）
・[ ] Phase D：2.5D 等角辦公室與人物動畫（預估 40,000 tokens）
・[ ] Phase E：React UI 與手機遊玩體驗（預估 30,000 tokens）
・[ ] Phase F：完整測試、平衡、存檔及驗收（預估 30,000 tokens）

## 4. 規格文件索引
・`docs/GDD.md`：核心遊戲規則、四大部門任務流、屬性與長才、保經財務防重複結算、設備與成長。
・`docs/BALANCE.md`：開局數值、4 名初始員工、4 種產業、24 個事件模板、平衡驗收目標。
・`docs/IMPLEMENTATION_PLAN.md`：技術架構、目錄結構、Phase A–F 必交付檔案、Vitest／Playwright／效能驗收標準。

## 5. 已知風險與備忘
・Playwright WebKit 僅能模擬版面與互動，仍須 Gary 於 iPhone Safari 實機驗證手感與 30 FPS 效能。
・若接近額度檢查點，優先保留核心模擬、財務防重複結算、存檔防呆與完整測試品質，不犧牲系統正確性。

## 6. Phase A 驗收紀錄

2026-12-27 完成工具鏈與版本鎖定、繁中開局預覽、核心型別與指令、Mulberry32、集中平衡設定、架構與存檔契約、CI。新增 tsconfig.engine.json 獨立檢查引擎與資料，另以開局資料及瀏覽器煙霧測試驗證設定和版面。

Node.js 24 乾淨安裝後，typecheck、Vitest 8 項（含開局設定 2 項）、Vite build、Playwright 4 個環境全部通過。手機為 WebKit 模擬。尚未實作每日模擬、存檔及辦公室場景。未合併或部署。執行環境未提供快取命中統計，無法精確計算累計 non-cached tokens。


## 7. Phase B–C 驗收與檢查點停手紀錄（2026-12-27 UTC+8）

### 完成範圍
・Phase A（專案初始化與架構契約）：已完成並提交（`4d32fcd`）。
・Phase B（核心模擬、附錄式帳本、防重複結算、應收款、薪資、排程與 IndexedDB 持久化）：已完成並提交（`37c163e`）。
・Phase C（四大部門任務流、4 種產業客戶生命週期、12 種長才、6 種設備、徵才系統、24 種事件模板共 51 項決策、300 場長期平衡模擬與 `docs/BALANCE_REPORT.md`）：已完成並通過全部驗證。
・尚未開發：Phase D（2.5D PixiJS 辦公室與人物動畫）、Phase E（完整 React 管理介面與手機底部導覽）、Phase F（最終平衡微調、完整 E2E 截圖與發布驗收）。

### 自動化驗證結果
・`npm run typecheck`（含 `tsconfig.engine.json` 純引擎隔離檢查）：通過。
・`npm test`（Vitest）：13 個測試檔、90 項測試全數通過（含 300 場 24 個遊戲月模擬，共推進 195,716 遊戲日）。
・核心不變量與帳務稽核：0 筆不變量違反、0 筆重複佣金或重複收款、0 筆重複事件決策。
・`npm run build`：通過（`dist/assets/index-*.js` 225.48 kB，gzip 71.79 kB，遠低於 700 kB 門檻）。
・`npm run test:e2e`（Playwright 基礎煙霧測試，chromium／webkit／mobile-390／mobile-375）：4/4 通過。

### 300 場長期模擬首輪平衡發現（詳見 `docs/BALANCE_REPORT.md`）
・保守策略：存活率 58%（目標 80–100%）、期末現金中位數 -NT$231,263、續保率 88.00%、新約轉換率 9.47%。
・平衡策略：存活率 53%（目標 75–95%）、期末現金中位數 -NT$599,239、續保率 88.15%、新約轉換率 11.47%（目標 40–75%）。
・積極策略：存活率 29%（目標 30–80%）、期末現金中位數 -NT$897,190、續保率 85.43%、新約轉換率 17.69%。
・結論：續保率、第 12 月客戶數、期末人數與每月決策數皆達標，但新約轉換率過低與服務積案堆積（最長 509 天）導致現金流吃緊，後續須先微調商機到期時間與 CE 產能參數。

### 額度消耗與阻塞項目
・Codex（`gpt-6.3-astra medium`，公式 `input_tokens - cached_input_tokens + output_tokens`）：
  ・Phase A：58,203 non-cached tokens
  ・Phase B：85,635 non-cached tokens
  ・Phase C：102,075 non-cached tokens
  ・累計：**245,913 non-cached tokens**（已達 200,000 檢查點，嚴守 250,000 硬停損，立即停手回報）。
・Claude Code（`Opus 5.6`）：
  ・本機執行 `claude auth status` 顯示 `loggedIn: false`，尚未執行獨立審查；5 小時配額消耗 **0%**（檢查點 8%、硬停損 12%）。
