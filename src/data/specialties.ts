import type { Department, Industry, PolicyLine } from '../engine/types'

export const industryFocus = {
  semiconductor: 'semiconductor', logistics: 'marine_logistics',
  renewables: 'renewable_energy', manufacturing: 'industrial_mfg',
} as const satisfies Record<Industry, string>
export const lineFocus = {
  property: 'pd_bi', marine: 'marine_stp', engineering: 'engineering', liability: 'liability',
} as const satisfies Record<PolicyLine, string>
const risk = [...Object.values(lineFocus), 'major_complex'] as const
export const specialties = {
  CE: Object.values(industryFocus), RI: risk, Claim: risk,
  Operation: ['policy_audit', 'accounting', 'admin_support'],
} as const satisfies Record<Department, readonly string[]>
export type Specialty = typeof specialties[Department][number]
export const specialtyLabels: Record<Specialty, string> = {
  semiconductor: '半導體高科技', marine_logistics: '海運物流', renewable_energy: '再生能源',
  industrial_mfg: '工業製造', pd_bi: 'PD/BI財產與營業中斷', marine_stp: '水險與STP',
  engineering: '工程險', liability: '責任險', major_complex: '重大複雜理賠',
  policy_audit: '保單核對', accounting: '帳務結算', admin_support: '行政支援',
}
export const renewalLabels = {
  defend_price: '維持報價', risk_engineering: '風險工程改善', restructure_market: '重整市場配置',
}
export const negotiationLabels = {
  conservative_panel: '穩健安排再保人', aggressive_terms: '爭取優惠條件', capacity_push: '優先爭取承保額度',
}
