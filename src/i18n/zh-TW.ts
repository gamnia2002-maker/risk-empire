import { balance } from '../data/balance'
import { events } from '../data/events'
import type { Attribute, Department, EventTemplateId, TaskType } from '../engine/types'
export { industryNames } from '../data/industries'
export { traits } from '../data/traits'
export { equipment } from '../data/equipment'
export const departments = { CE: '業務部', RI: '再保部', Claim: '理賠部', Operation: '營運部' }
export const departmentIds = Object.keys(departments) as Department[]
export const attributes: Record<Attribute, string> = {
  sales: '業務能力', expertise: '專業能力', globalMarket: '國際市場能力',
  claims: '理賠能力', loyalty: '忠誠度', management: '營運管理能力',
}
export const lines = { property: '財產險', marine: '海上保險', liability: '責任險', engineering: '工程險' }
export const tasks: Record<TaskType, string> = {
  acquisition: '開發客戶',
  interview: '需求訪談',
  proposal: '規劃提案',
  confirmation: '投保確認',
  renewal: '辦理續保',
  maintenance: '客戶維繫',
  consulting: '顧問服務',
  riskReview: '風險評估',
  marketContact: '市場詢價',
  negotiation: '洽談條件',
  ordinaryClaim: '一般理賠',
  majorClaim: '重大理賠',
  placementCheck: '分保覆核',
  policyCheck: '保單覆核',
  administration: '行政作業',
  commissionCheck: '佣金核對',
  correction: '文件更正',
}
export const categories = {
  new: '新契約佣金',
  renewal: '續保佣金',
  brokerage: '再保經紀收入',
  fee: '顧問費',
  eventIncome: '其他收入',
  payroll: '薪資',
  personnelCost: '人事附加費用',
  rent: '辦公室租金',
  overhead: '行政費用',
  maintenance: '設備維護',
  recruitment: '招募費用',
  equipment: '設備採購',
  expansion: '辦公室擴建',
  floorExpansion: '樓層擴建',
  decor: '外觀裝潢家具',
  annualBonus: '年終獎金',
  eventExpense: '專案支出',
  writeOff: '呆帳損失',
}
export const titles = {
  office: '營運總部',
  executive: '年度報告與成就',
  staff: '人才招募與團隊',
  clients: '客戶與保單',
  departments: '部門與積案',
  events: '事件與決策',
  finance: '經營財務',
  settings: '系統與存檔',
  equipment: '設備與擴建',
}
export const person = (e: { id: string; name: string }) => e.name
const local: Partial<Record<EventTemplateId, string>> = {
  E14: '人工智慧伺服器重大貨損',
  E19: '業務部反映再保進度落後',
  E20: '業務部與理賠部溝通失衡',
  E21: '業務部與再保部爭功',
  E23: '營運部拒絕急件',
}
export const eventName = (id: EventTemplateId) => local[id] ?? events[id].name
export const money = (n: number) => n.toLocaleString('zh-TW') + ' 元'
export function date(day: number) {
  const d = Math.max(day - 1, 0),
    t = balance.time
  return (
    '第 ' +
    (1 + Math.floor(d / t.daysPerYear)) +
    ' 年 ' +
    (1 + Math.floor((d % t.daysPerYear) / t.daysPerMonth)) +
    ' 月 ' +
    (1 + (d % t.daysPerMonth)) +
    ' 日'
  )
}

export const saveLabels = {
  loading: '讀取中',
  unsaved: '尚未存檔',
  saving: '儲存中',
  saved: '已儲存',
  saveFailed: '儲存失敗',
  loadFailed: '讀取失敗',
}
export const errors: Record<string, string> = {
  樓層已滿: '這一層已滿，請選擇其他樓層。',
  'Invalid specialty': '請選擇部門內的專業分支。',
  'Invalid task force': '請選擇至少兩個部門，每個部門限一人，或清空小組。',
  'Invalid renewal': '請確認客戶有有效保單及續保策略。',
  'Invalid stance': '請確認臨分協商方式。',
  'Unavailable client': '找不到客戶或客戶已流失。',
  'Insufficient cash': '現金不足。',
  'Cannot expand': '尚未符合擴建條件。',
  'Reassign workstation first': '請先將工作站轉交其他同仁。',
  'Pending employee decision': '請先處理這位同仁的待決事件。',
  'Candidate or seat unavailable': '人選已更新或座位已滿。',
}

export const messages = {
  saved: '進度已儲存',
  filePrefix: '風險事務所-',
  exportFailed: '無法匯出存檔，請稍後再試。',
  replaceSave: '匯入後將取代目前進度，確定繼續嗎？',
  imported: '已匯入存檔',
  invalidSave: '存檔格式錯誤或版本不相容，請選擇有效的遊戲存檔。',
  commandFailed: '目前無法執行，請確認條件後再試。',
  defaultCompany: '風險事務所',
  enterName: '請輸入公司名稱',
} as const

export const saveErrors = {
  quota: '儲存空間不足，請清出空間後再試。',
  connection: '存檔連線中斷，請稍後再試。',
  lock: '其他分頁正在使用存檔，請關閉該分頁後重新載入。',
  unavailable: '瀏覽器無法使用本機儲存，請允許網站儲存資料或離開私密瀏覽。',
  unknown: '無法儲存或讀取進度，請稍後再試。',
} as const

export const living = {
  all: '全部',
  abnormal: '異常',
  burnout: '過勞',
  away: '缺勤中',
  history: '離職紀錄',
  none: '目前沒有符合條件的同仁。',
  pay: '薪資滿意度',
  pressure: '代理壓力',
  covering: '代理客戶',
  leave: '核准 1 天特休回血',
  raise: '專案小幅調薪',
  bonus: '激勵獎金',
  cover: '代理人',
  returnDay: '預計復工',
  empty: '目前無人代理',
  backup: '副窗口',
  fiction: '遊戲中的客戶公司名稱純屬虛構。',
  activity: '辦公室動態',
  shortActivity: '動態',
  quiet: '目前沒有新動態。',
  missing: 'VIP 尚無副窗口',
  owner: '主要窗口',
  noOwner: 'VIP 尚無主要窗口',
  paid: '特休',
  sick: '病假',
  rest: '強制休息',
  resignation_risk: '有離職風險',
  salary_unhappy: '不滿薪資',
  frustrated: '挫折',
  tired: '疲憊',
  happy: '愉快',
  calm: '平穩',
  focused: '專注',
} as const

export const officeActivityCopy = {
  deal: '保單成交。',
  claim: '收到理賠通知。',
  call: '客戶來電。',
  absence: '同仁休假中。',
  client_owner_absent_call: '客戶來電，負責人不在。',
  coworker_auto_covered: '同仁已接手服務。',
  multi_staff_absent_alert: '部門有多位同仁請假。',
  firefighter_burnout_complaint: '同仁反映代理工作過多。',
  owner_returned_handover: '案件已交回負責人。',
  resigned_client_reassignment: '負責人離職，請安排交接。',
  paid_leave: '已核准有薪休假。',
  raise: '已調高薪資。',
  bonus: '已發放即時獎金。',
} satisfies Record<import('../engine/types').ActivityType, string>

export const traitDescriptions = {
  T01: '開發更快，新契約成交率提高，續保率略降。',
  T02: '續保更快、成功率更高，開發較慢。',
  T03: '市場詢價更快，更容易取得承保額度，薪資較高。',
  T04: '洽談更快，更容易取得承保額度。',
  T05: '文件與理賠品質提高，處理速度略降。',
  T06: '重大理賠處理更快，理賠品質提高，一般理賠略慢。',
  T07: '營運作業更快，文件品質提高。',
  T08: '減少團隊摩擦，每月士氣增加 2 點。',
  T09: '文件與理賠品質提高 15 點，處理速度降低 15%。',
  T10: '開發更快，新契約成交率提高，薪資較高。',
  T11: '工作效率提高 20%，疲勞增加 35%。',
  T12: '隊友經驗值增加 20%，自身效率降低 10%。',
  T13: '擔任主管時，領導分數增加 8 點。',
  T14: '跨部門協作效率提高 10%。',
  T15: '危機期間的士氣損失減少 25%。',
  T16: '可多忍受 7 天欠薪，減薪造成的士氣損失減半。',
  T17: '事件造成的士氣損失減少 25%。',
  T18: '代理工作效率提高 10%。',
  T19: '工作造成的疲勞減少 15%。',
  T20: '咖啡吧帶來額外的心情加成。',
  T21: '每月士氣增加 1 點。',
  T22: '經驗值增加 15%，心情低落時損失更大。',
  T23: '獨立工作效率提高 8%，較容易與同事摩擦。',
  T24: '獎金帶來的士氣增幅提高 30%，欠薪耐心減少 7 天。',
} as const

export const crisisLabels = {
  normal: '營運正常',
  warning: '現金預警',
  bonus_freeze: '停發獎金',
  arrears: '欠薪危機',
  exodus: '離職潮',
} as const

export const equipmentBonuses = {
  ergonomic: '工作疲勞減少 5%',
  dualMonitor: '文件效率提高 8%',
  coffeeBar: '體力恢復加快 10%',
  itSystem: '營運效率提高 15%',
  meetingRoom: '業務與再保協作效率提高 8%',
  claimRoom: '重大理賠效率提高 15%，品質增加 5 點',
} as const

export const placementErrors = {
  ENTRANCE_BLOCKED: '請保留入口與通道。',
  SEAT_BLOCKED: '這裡是固定座位。',
  TILE_OCCUPIED: '這一格已有物件。',
  DISCONNECTS_OFFICE: '這會擋住通往座位的路。',
  FLOOR_LOCKED: '此樓層尚未開放。',
  OUT_OF_BOUNDS: '請選擇格線內的位置。',
  ITEM_NOT_FOUND: '找不到這件物品。',
}
export const milestoneNames = {
  hired: '加入團隊', promoted: '職級晉升', appointed_leader: '接任部門主管',
  major_claim: '處理重大理賠', survived_crisis: '度過財務危機',
}
