# RISK HOUSE｜風險事務所

> 品牌更名：遊戲官方顯示名稱已由「RISK EMPIRE｜風險帝國」更名為 **RISK HOUSE｜風險事務所**（英文：RISK HOUSE）。GitHub Repo 名稱、網址路徑 `/risk-empire/`、IndexedDB 資料庫名稱與 localStorage 鍵值維持不變，既有存檔與書籤完全保留。

商業產險保險經紀人經營養成模擬遊戲（60% 經營養成＋40% 商業產險專業）。

・類型：單人企業經營、人才養成、商業產險策略模擬（即時模擬可暫停／1x／3x）
・視覺：2.5D 等角精品商務微縮辦公室＋樓層切換架構（v0.1 開放 1F）
・技術棧：React＋TypeScript＋PixiJS＋Zustand＋Vite＋IndexedDB（Local-First）
・預定部署：https://gamnia2002-maker.github.io/risk-empire/

詳細專案規則、進度與設計文件請見 `PROJECT_NOTES.md` 與 `docs/`。

## 本機開發

使用 Node.js 24，執行 `npm ci` 與 `npm run dev`，開啟終端機顯示的 `/risk-empire/` 網址。Phase A 提供唯讀開局預覽。

- `npm run typecheck` 檢查完整專案與無 DOM 的引擎。
- `npm test` 執行 Vitest，`npm run test:sim` 單獨檢查模擬資料，目前涵蓋開局設定。
- 首次執行 `npx playwright install chromium webkit` 後，以 `npm run test:e2e` 驗證桌機與手機版面。
- `npm run build` 產生靜態檔至 `dist/`。

詳見[架構](docs/ARCHITECTURE.md)與[存檔格式](docs/SAVE_SCHEMA.md)。
