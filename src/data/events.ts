import type { Department, EventEffect, EventTemplateId } from '../engine/types'

export type Trigger = 'semiconductor' | 'logistics' | 'renewables' | 'manufacturing' | 'proposal' |
  'renewal' | 'beforeExpiry' | 'serviceBacklog' | 'loyal' | 'placement' | 'riskReview' | 'riStaff' |
  'cargo' | 'fire' | 'solar' | 'marine' | 'claim' | 'riOverload' | 'claimBacklog' | 'jointWin' |
  'overworked' | 'documents' | 'raise'
type Target = Department | 'otherCE' | 'consulting' | 'deadline'
export type EffectSpec = [EventEffect['code'], number, number?, Target?]
export interface Choice { label: string; effects: EffectSpec[] }
export interface Template {
  name: string
  trigger: Trigger
  source: 'case' | 'management'
  major: boolean
  options: { A: Choice; B: Choice; C?: Choice }
}

const option = (label: string, ...effects: EffectSpec[]): Choice => ({ label, effects })
const work = (department: Target, wu: number): EffectSpec => ['WU', wu, wu, department]
const morale = (department: Department, n: number): EffectSpec => ['MOR', n, n, department]
const routine = option('依現有案件順序處理', ['TR', -12, -8], ['RISK', 5, 10], ['quality', -5])
function define(name: string, trigger: Trigger, A: Choice, B: Choice,
  source: Template['source'] = 'case', major = false): Template {
  return { name, trigger, source, major, options: major ? { A, B, C: routine } : { A, B } }
}

// PP uses percentage points. Money is NT$, salary and commission changes are relative basis points.
export const events: Record<EventTemplateId, Template> = {
  E01: define('半導體新廠商機', 'semiconductor',
    option('投入專案資源', ['CASH', -50000, -30000], work('CE', 30), ['PP', 10]), option('一般提案', ['PP', -3])),
  E02: define('物流企業比價', 'logistics',
    option('強化服務方案', work('CE', 20), ['PP', 5, 10]), option('維持原方案', ['PP', -5])),
  E03: define('綠能專案詢價', 'renewables',
    option('外部技術協助', ['CASH', -70000, -40000], ['quality', 10]), option('內部研究', work('CE', 30), ['quality', 5])),
  E04: define('製造業緊急投保', 'manufacturing',
    option('優先處理', work('CE', 20), work('Operation', 10), ['PP', 8], ['FAT', 3, 3, 'CE']),
    option('一般排程', ['PP', -8])),
  E05: define('客戶要求額外顧問服務', 'proposal',
    option('接受獨立顧問委任', work('consulting', 40), ['agreedFee', 60000, 100000]), option('婉拒', ['TR', -5, -2])),
  E06: define('競爭對手低價搶單', 'renewal',
    option('調整本案經紀收入', ['revenueBps', -1000], ['PP', 10]), option('增加服務', work('CE', 25), ['PP', 5])),
  E07: define('客戶高層更換', 'beforeExpiry',
    option('安排拜訪', ['CASH', -20000], ['TR', 6, 10]), option('維持既有聯繫', ['TR', -8, -4])),
  E08: define('客戶抱怨回覆過慢', 'serviceBacklog',
    option('調整優先順序', ['TR', 5], ['delayDays', 3, 3, 'otherCE']), option('維持排程', ['TR', -10, -5]), 'management'),
  E09: define('長期客戶肯定', 'loyal',
    option('投入客戶關係', ['CASH', -20000], ['TR', 5], ['REP', 2]), option('感謝回覆', ['TR', 2], ['REP', 1]), 'management'),
  E10: define('再保容量不足', 'placement',
    option('擴大市場詢價', work('RI', 35), ['PP', 10]), option('重新協調方案', work('CE', 20), ['PP', 4])),
  E11: define('再保市場要求補件', 'riskReview',
    option('優先補件', work('RI', 20), work('Operation', 15), ['MKT', 3]), option('一般補件', ['delayDays', 5, 5, 'deadline'])),
  E12: define('市場關係建立機會', 'riStaff',
    option('投入市場交流', ['CASH', -80000, -50000], ['MKT', 8, 12]), option('暫不參與'), 'management'),
  E13: define('再保市場緊縮', 'placement',
    option('擴大市場接洽', work('RI', 30), ['MKT', 2], ['PP', 5]), option('接受市場限制', ['PP', -10])),
  E14: define('AI 伺服器重大貨損', 'cargo',
    option('跨部門專案', ['CASH', -80000, -50000], work('CE', 20), work('Claim', 40), ['TR', 5, 8]),
    option('外部專業協助', ['CASH', -180000, -120000], work('Claim', -40), ['TR', 3, 6]), 'case', true),
  E15: define('工廠火災及營業中斷', 'fire',
    option('成立專案小組', work('CE', 30), work('Claim', 40), ['quality', 8]),
    option('委託外部協助', ['CASH', -250000, -150000], work('Claim', -50)), 'case', true),
  E16: define('水上型太陽能事故', 'solar',
    option('技術調查支援', ['CASH', -120000, -80000], ['quality', 10]),
    option('內部協調', work('Claim', 40), ['quality', 3]), 'case', true),
  E17: define('海運貨物受損', 'marine',
    option('優先蒐證', work('Claim', 15), ['quality', 8]), option('一般流程')),
  E18: define('理賠文件不完整', 'claim',
    option('協助客戶補件', work('Claim', 20), work('Operation', 10), ['TR', 3]),
    option('等待補件', ['delayDays', 7], ['TR', -6, -3])),
  E19: define('CE 抱怨 RI 太慢', 'riOverload',
    option('協調優先順序', ['CULT', 3], morale('RI', 3), morale('CE', 2)),
    option('要求加速', ['FAT', 8, 8, 'RI'], morale('RI', -5)), 'management'),
  E20: define('CE 與 Claim 溝通失衡', 'claimBacklog',
    option('共同客戶會議', work('CE', 15), work('Claim', 15), ['TR', 5], ['CULT', 3]),
    option('維持分工', ['CULT', -5], morale('CE', -3), morale('Claim', -3)), 'management'),
  E21: define('CE 與 RI 搶功', 'jointWin',
    option('共同獎金', ['CASH', -60000, -30000], morale('CE', 8), morale('RI', 8), ['CULT', 5]),
    option('維持原制度', morale('RI', -8), ['CULT', -4])),
  E22: define('員工過勞', 'overworked',
    option('強制休息', ['FAT', -20], ['MOR', 5], ['restDays', 1]),
    option('維持工作', ['FAT', 10], ['MOR', -8], ['RISK', 5]), 'management'),
  E23: define('Operation 拒絕急件', 'documents',
    option('優先補件', work('CE', 15), work('Operation', 15), ['RISK', -5]),
    option('延後生效', ['delayDays', 5], ['TR', -5]), 'management'),
  E24: define('明星人才要求加薪', 'raise',
    option('調薪', ['salaryBps', 1000], ['MOR', 12]), option('暫緩調薪', ['MOR', -10], ['recheckDays', 30]), 'management'),
}
