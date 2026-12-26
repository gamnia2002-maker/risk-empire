# 存檔契約 v1

Phase A 定義格式，IndexedDB 與匯入流程依後續階段實作。

## 格式

IndexedDB 資料庫 `risk-empire` 版本 1。資料庫版本控制物件儲存區結構，JSON 的 `schemaVersion` 控制內容格式。

| 儲存區 | 主鍵 | 值 |
| --- | --- | --- |
| saves | saveId | 最新有效 SavePayload |
| backups | [saveId, revision] | 舊版完整 SavePayload，依版本保留至少最近三份有效備份 |
| leases | saveId | 備援寫入鎖，含 ownerId、epoch、expiresAt |

匯出單一 UTF-8 JSON 物件。欄位以 [SavePayload](../src/engine/types.ts) 為準，所有 GameState 欄位位於根層。

- 識別與版本含 schemaVersion（1）、gameVersion、saveId、revision（非負安全整數，逐次遞增）。
- 模擬含 initialSeed、rngState、gameDay、nextSequence、speed、resumeSpeed、processedCommandIds、settings。
- 營運含 company、departmentPriorities、employees、candidates、clients、opportunities、policies、placements、tasks、events、ledger、receivables、equipment、office、progression。
- 保留候選人、事件目標、冷卻、優先佇列、選項與已抽樣效果。載入不重新抽樣。排除動畫、分頁鎖及系統時間。

## 寫入與復原

每個 saveId 優先取得獨占 Web Lock。無此 API 時，以 IndexedDB 讀寫交易取得租約，定期續租。每次寫入在同一交易檢查持有人、epoch、到期日及預期 revision，失去租約立即停止推進。第二分頁提示遊戲已開啟。需測試同時搶鎖、逾時接管與舊持有人延遲寫入。

每 30 秒自動儲存。招募、購買、收入確認、收款及重大決策後立即要求儲存。頁面隱藏先停止推進，再嘗試保存。序列化寫入請求，在完成指令或整日步進後擷取一致快照。以單一 readwrite 交易備份舊版、更新主檔及清理過期備份。僅在交易完成後回報成功。失敗須通知玩家並保留原檔，可依版本由新到舊驗證備份後復原。

## 匯入驗證

1. 在記憶體解析未知輸入，檢查版本。拒絕未來版本及無遷移路徑的舊版。逐版遷移後重新驗證，包含固定 fixture 的回歸測試。
2. 驗證必要欄位、型別、列舉、有限數值、金額與基點整數、uint32 亂數狀態、能力 1–100、信任等分數 0–100、機率 0–1。危機中的現金可為負。
3. 檢查 ID 唯一性、跨表引用、有效方案與保單年度、座位與格位容量、任務進度及事件狀態。已決策事件不得回到待處理佇列。
4. 重播追加式帳本，修正只能另記沖銷。檢查交易鍵唯一，至少涵蓋 `revenue:policyId:term:CE`、`revenue:placementId:RI`、`revenue:serviceId:FEE`、`collection:receivableId`、`payroll:employeeId:gameMonth`、`rent:officeId:gameMonth` 與 `purchase:commandId`。核對期末現金等於期初加實收減實付，期末應收等於期初加認列減收款及沖銷，並逐筆對應未結清餘額。
5. 全部通過後才取得寫入權並以本機下一版號原子提交。任一步失敗均不得覆蓋現有存檔。
