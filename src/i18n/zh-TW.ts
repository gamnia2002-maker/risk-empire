import { balance } from '../data/balance'
import { events } from '../data/events'
import type { Attribute, Department, EventTemplateId, TaskType } from '../engine/types'
export { industryNames } from '../data/industries'
export { traits } from '../data/traits'
export { equipment } from '../data/equipment'
export const departments = { CE: '業務部', RI: '再保部', Claim: '理賠部', Operation: '營運部' }
export const departmentIds = Object.keys(departments) as Department[]
export const attributes: Record<Attribute, string> = {
  BD: '業務開發',
  INS: '保險專業',
  NEG: '談判技巧',
  ANA: '風險分析',
  REL: '客戶關係',
  OPS: '作業管理',
  TEAM: '團隊合作',
  LEAD: '領導能力',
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
export const person = (e: { id: string; name: string }) =>
  (({ S001: '林柏翰', S002: '吳彥廷', S003: '陳薇安', S004: '黃佳敏' }) as Record<string, string>)[e.id] ??
  e.name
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
  connectionLost: '存檔連線中斷，請關閉其他遊戲分頁後重新載入。',
  saved: '進度已儲存',
  saveFailed: '無法儲存進度，請檢查瀏覽器儲存空間。',
  filePrefix: '風險帝國-',
  exportFailed: '無法匯出存檔，請稍後再試。',
  replaceSave: '匯入後將取代目前進度，確定繼續嗎？',
  imported: '已匯入存檔',
  writeFailed: '無法寫入存檔，請檢查儲存空間。',
  invalidSave: '存檔格式錯誤或版本不相容，請選擇有效的遊戲存檔。',
  commandFailed: '目前無法執行，請確認條件後再試。',
  defaultCompany: '風險帝國',
  enterName: '請輸入公司名稱',
} as const
