import type { Department, EventEffect, EventTemplateId } from '../engine/types'

export type Trigger = 'burnout' | 'reassignment' | 'fab' | 'largeRenewal' | 'audit' | 'semiconductor' | 'logistics' | 'renewables' | 'manufacturing' | 'proposal' |
  'renewal' | 'beforeExpiry' | 'serviceBacklog' | 'loyal' | 'placement' | 'riskReview' | 'riStaff' |
  'cargo' | 'fire' | 'solar' | 'marine' | 'claim' | 'riOverload' | 'claimBacklog' | 'jointWin' |
  'overworked' | 'documents' | 'raise' | 'poaching' | 'retention' | 'headOffer' | 'yearEnd' | 'multiFloor' | 'crowded'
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
  firefighter_burnout_complaint: {
    name: '代理工作負擔過重', trigger: 'burnout', source: 'management', major: false,
    options: { A: option('安排休假'), B: option('重新分配工作'), C: option('發放即時獎金') },
  },
  resigned_client_reassignment: define('原負責人離職', 'reassignment',
    option('指派建議人選'), option('另選負責人'), 'management'),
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
  E14: define('人工智慧伺服器重大貨損', 'cargo',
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
  E19: define('業務部反映再保進度落後', 'riOverload',
    option('協調優先順序', ['CULT', 3], morale('RI', 3), morale('CE', 2)),
    option('要求加速', ['FAT', 8, 8, 'RI'], morale('RI', -5)), 'management'),
  E20: define('業務部與理賠部溝通失衡', 'claimBacklog',
    option('共同客戶會議', work('CE', 15), work('Claim', 15), ['TR', 5], ['CULT', 3]),
    option('維持分工', ['CULT', -5], morale('CE', -3), morale('Claim', -3)), 'management'),
  E21: define('業務部與再保部爭功', 'jointWin',
    option('共同獎金', ['CASH', -60000, -30000], morale('CE', 8), morale('RI', 8), ['CULT', 5]),
    option('維持原制度', morale('RI', -8), ['CULT', -4])),
  E22: define('員工過勞', 'overworked',
    option('強制休息', ['FAT', -20], ['MOR', 5], ['restDays', 1]),
    option('維持工作', ['FAT', 10], ['MOR', -8], ['RISK', 5]), 'management'),
  E23: define('營運部拒絕急件', 'documents',
    option('優先補件', work('CE', 15), work('Operation', 15), ['RISK', -5]),
    option('延後生效', ['delayDays', 5], ['TR', -5]), 'management'),
  E24: define('明星人才要求加薪', 'raise',
    option('調薪', ['salaryBps', 1000], ['MOR', 12]), option('暫緩調薪', ['MOR', -10], ['recheckDays', 30]), 'management'),
  E25: define('晶圓廠無塵室微粒污染', 'fab',
    option('委請專家鑑定污染來源', ['CASH', -35000], ['quality', 12]),
    option('彙整廠內檢測紀錄', work('Claim', 24), ['quality', 5]), 'case', true),
  E26: define('人工智慧伺服器轉運途中受潮', 'cargo',
    option('追查轉運溫溼度紀錄', work('Claim', 16), ['TR', 5]),
    option('先送現場照片供查勘', ['quality', -4]), 'case', true),
  E27: define('颱風扯斷水面型光電浮臺繫纜', 'solar',
    option('安排水下勘查', ['CASH', -28000], ['quality', 10]),
    option('調閱發電與風速紀錄', work('Claim', 20), ['TR', 2]), 'case', true),
  E28: define('多家供應商爭議財損與停工期間', 'fire',
    option('逐廠核對復工時程與營業損失', work('Claim', 30), ['quality', 12]),
    option('先整理主廠損失清冊', ['TR', -3]), 'case', true),
  E29: define('保險公司援引除外條款拒賠', 'claim',
    option('比對批單並代客申覆', work('Claim', 15), ['TR', 6]), option('請保險公司書面說明', ['TR', -3])),
  E30: define('臨分市場驟緊，再保人縮減額度', 'placement',
    option('增洽其他再保人', work('RI', 15), ['PP', 3], ['MKT', -2]),
    option('接受較低額度再協商', ['PP', -12], ['MKT', -4])),
  E31: define('跨部門小組爭議業績歸屬', 'jointWin',
    option('依貢獻共同認列績效', morale('Operation', 4), ['CULT', 3]),
    option('由開發同仁獨列績效', morale('CE', 3), ['CULT', -5])),
  E32: define('同業挖角大型續保客戶', 'largeRenewal',
    option('提出三年理賠服務分析', work('CE', 12), ['PP', 6]), option('維持原報價', ['PP', -10])),
  E33: define('保單核對塞車，批單版本不一', 'audit',
    option('增派人手逐項核對', work('Operation', 8), ['quality', 6]), option('抽查主要條款', ['RISK', 4])),
  E34: define('再保人要求補充防災資料', 'riskReview',
    option('請客戶開發同仁協助訪廠', work('CE', 8), ['MKT', 2]), option('沿用上期資料', ['PP', -5])),
  E35: define('客戶要求揭露經紀報酬', 'proposal',
    option('逐項說明服務與報酬', work('CE', 4), ['TR', 4]), option('提供書面摘要', ['TR', 1])),
  E36: define('續保與新案爭用訪廠人力', 'renewal',
    option('優先安排續保訪廠', ['FAT', 2, 2, 'CE'], ['PP', 2]), option('改採視訊會議', ['TR', -2])),
  E37: define('競業挖角資深同仁', 'poaching',
    option('發放留任獎金', ['CASH', -18000], ['MOR', 6]), option('安排職涯面談', ['MOR', -4]), 'management'),
  E38: define('同仁提出離職，主管爭取慰留', 'retention',
    option('安排有薪休假', ['restDays', 1], ['MOR', 8]), option('維持原排班', ['MOR', -5]), 'management'),
  E39: define('同業高薪挖角核心主管', 'headOffer',
    option('調薪留才', ['salaryBps', 500], ['MOR', 10]), option('啟動接班計畫', ['MOR', -9], ['RISK', 3]), 'management'),
  E40: define('年終獎金評核標準引發爭議', 'yearEnd',
    option('委託外部薪酬調查', ['CASH', -12000], ['CULT', 3]), option('沿用原評核方式', ['MOR', -3]), 'management'),
  E41: define('跨樓層交接頻頻漏件', 'multiFloor',
    option('增設文件收發站', ['CASH', -15000], ['RISK', -3]), option('改由同仁輪值', ['FAT', 5]), 'management'),
  E42: define('座位已滿，擴建前如何接待客戶？', 'crowded',
    option('短租會議室', ['CASH', -8000], ['REP', 1]), option('分時接待', ['FAT', 3]), 'management'),
}

export const officeActivityCopy = {
  client_owner_absent_call: ['客戶來電，負責人不在。', 'Client called while the owner was away.'],
  coworker_auto_covered: ['同仁已接手服務。', 'A coworker took the call.'],
  multi_staff_absent_alert: ['部門有多位同仁請假。', 'Several team members are away.'],
  firefighter_burnout_complaint: ['同仁反映代理工作過多。', 'A coworker reported excessive coverage work.'],
  owner_returned_handover: ['案件已交回負責人。', 'Work returned to the account owner.'],
  resigned_client_reassignment: ['負責人離職，請安排交接。', 'The owner has left. Reassign the account.'],
  paid_leave: ['已核准有薪休假。', 'Paid leave approved.'],
  raise: ['已調高薪資。', 'Salary increased.'],
  bonus: ['已發放即時獎金。', 'Spot bonus paid.'],
} satisfies Record<import('../engine/types').ActivityType, [string, string]>
