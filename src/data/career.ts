export const ranks = [
  { id: 'assistant', name: '助理', experience: 0 },
  { id: 'specialist', name: '專員', experience: 100 },
  { id: 'senior_specialist', name: '資深專員', experience: 260 },
  { id: 'manager', name: '經理', experience: 480 },
  { id: 'associate_director', name: '協理', experience: 750 },
  { id: 'department_head', name: '部門主管', experience: 1050 },
] as const
export type Rank = typeof ranks[number]['id']

export const bonusPolicies = {
  conservative: { name: '保守', bps: 2000, morale: -6, poaching: 1.6 },
  market: { name: '市場標準', bps: 5000, morale: 3, poaching: 1 },
  incentive: { name: '激勵分紅', bps: 8500, morale: 9, poaching: 0.5 },
}
export type BonusPolicy = keyof typeof bonusPolicies

export const levels = [
  { level: 1, name: '創業公司', staff: 0, reputation: 0, cash: 0, heads: 0 },
  { level: 2, name: '精品保經', staff: 6, reputation: 55, cash: 1000000, heads: 1 },
  { level: 3, name: '區域領先保經', staff: 12, reputation: 65, cash: 2000000, heads: 2 },
  { level: 4, name: '產業指標保經', staff: 24, reputation: 80, cash: 4000000, heads: 3 },
  { level: 5, name: '全國型保經', staff: 40, reputation: 90, cash: 8000000, heads: 4 },
] as const
