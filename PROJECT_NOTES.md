# PROJECT_NOTES.md — RISK EMPIRE｜風險帝國

最後更新：2026-12-27（UTC+8）
當前分支：`feat/v0.1-mvp`
狀態：v0.1 MVP Phase A 完成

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
・[ ] Phase B：核心模擬、財務及存檔（預估 45,000 tokens）
・[ ] Claude Code 審查（架構、財務防重複結算、存檔一致性）
・[ ] Phase C：四大部門、客戶、徵才、24 事件及長期模擬（預估 35,000 tokens）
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
