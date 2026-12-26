# 存檔契約 v3

新版存檔使用 `schemaVersion: 3`，寫入時標記遊戲版本 `0.5.0`。IndexedDB 儲存區結構維持第 1 版。

## 格式

IndexedDB 資料庫 `risk-empire` 版本 1。資料庫版本控制物件儲存區結構，JSON 的 `schemaVersion` 控制內容格式。

| 儲存區 | 主鍵 | 值 |
| --- | --- | --- |
| saves | saveId | 最新有效 SavePayload |
| backups | [saveId, revision] | 舊版完整 SavePayload，依版本保留至少最近三份有效備份 |
| leases | saveId | 備援寫入鎖，含 ownerId、epoch、expiresAt |

匯出單一 UTF-8 JSON 物件。欄位以 [SavePayload](../src/engine/types.ts) 為準，所有 GameState 欄位位於根層。

- 識別與版本含 schemaVersion（3）、gameVersion、saveId、revision（非負安全整數，逐次遞增）。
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

## 第 2 版專業分支與客戶設定

- 員工及候選人新增 `specialty` 與 `specialtyProficiency`，熟練度範圍為 0.8 至 1.3。員工專業必須符合[部門分支表](../src/data/specialties.ts)。改選分支後，熟練度從 0.8 起算。
- 客戶的 `taskForce` 儲存跨部門小組成員編號。空陣列代表未指派，組成小組須有二至四個部門，每部門一人。離職或轉調時移除該成員，未滿兩人即解散。
- `renewalStrategy` 與 `riNegotiation` 為客戶層級的持續設定，預設均為 `null`。前者在續保結算時套用，後者在臨時再保協商完成時套用。已認列的佣金不追溯調整。
- 事件範本編號為 E01 至 E36。歷史事件沿用原本的效果與交易鍵。

## 第 3 版樓層、職涯與年終獎金

- `office.unlockedFloors` 由 1F 依序增加，`headcountCap` 是全公司人數上限。各層座位編號依序為 1 至 8、9 至 16、17 至 32、33 至 60。員工的 `floorId` 與 `seatId` 必須相符，座位不得重複。
- 擴建以 `floor_expand_${floor}` 記帳。月租按入帳當時已開放的樓層累加。純外觀家具存入 `office.decor`，每層每款限購一次，交易鍵為 `decor_${decorId}_f${floor}`。原有六種功能設備仍使用 `equipment`。
- `rank` 依序為助理、專員、資深專員、經理、協理、部門主管。`experience` 按已完成任務的實際貢獻累計，與能力成長消耗的 `exp` 分開計算。主管職級須另行任命才會設定 `isDepartmentHead`，每部門至多一人。師徒配對依現職與部門即時計算。
- `progression.level` 依人數、聲譽、現金及在任主管數同時判定，範圍為 1 至 5。原有擴建資格與專業成就旗標獨立保留。
- `annualBonusPolicy` 預設為市場標準。每年第 12 個月月底依當月薪資總額發放，交易鍵為 `annual_bonus_y${year}`。`lastBonusPolicy` 在首次發放前為 `null`，之後依最近實發政策調整挖角與慰留事件權重。事件編號擴充至 E42。

## 舊版遷移

第 0 版範例只有版本、存檔識別碼與修訂號，沒有遊戲進度。讀取時保留原有識別資料，以種子 1 建立初始狀態。第 1 版依員工部門、原始編制及能力補上專業，候選人依能力分派，客戶預設未組隊且未指定策略。遷移不推進亂數、不重算帳本，也不重新抽取事件。

第 1、2 版員工以助理起步，保留原有能力與薪資，將剩餘的 `exp` 複製為職涯經驗初值。原版沒有主管任命紀錄，公司等級從第 1 級重新評估。已擴建的總部拆為兩層，原第 9 至 16 席移至 2F，沿用舊版擴建交易鍵，不重複扣款。既有年度不追補獎金。

主檔、備份與匯入檔均先在記憶體遷移，再執行完整驗證。讀取不增加修訂號，下一次儲存或匯入才依目的存檔的修訂號遞增。
