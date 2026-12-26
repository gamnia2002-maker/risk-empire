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
