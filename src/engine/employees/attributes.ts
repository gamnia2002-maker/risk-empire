import { balance } from '../../data/balance'
import type { Attribute, Employee } from '../types'

export const attributes = ['sales', 'expertise', 'globalMarket', 'claims', 'loyalty', 'management'] as const
export const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, n))
export const roundWU = (n: number) => Math.round(n * 100) / 100

export function skill(e: Pick<Employee, 'attributes' | 'department'>, role: keyof typeof balance.weights = e.department) {
  return Object.entries(balance.weights[role]).reduce((sum, [a, w]) => sum + e.attributes[a as Attribute] * w, 0)
}

export function gainExperience(e: Employee, work: number, bonus = 0) {
  const { expPerPoint, expPerWU, monthlyGrowthCap } = balance.staff
  e.exp = Math.round((e.exp + work * expPerWU * (1 + clamp(bonus, 0, balance.traitLimits.expBonus))) * 10000) / 10000
  while (e.exp >= expPerPoint && e.growthThisMonth < monthlyGrowthCap) {
    const eligible = attributes.filter(a => a in balance.weights[e.department] && e.attributes[a] < 100)
    const next = eligible.sort((a, b) => e.attributes[a] - e.attributes[b])[0]
    if (!next) break
    e.attributes[next] = clamp(e.attributes[next] + 1)
    e.growthThisMonth++
    e.exp -= expPerPoint
  }
}
