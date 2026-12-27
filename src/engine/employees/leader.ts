import type { Department, Employee, GameState } from '../types'
import { present } from '../tasks/delegation'
import { rankIndex } from './career'
import { clamp } from './attributes'
import { modifier } from './traits'

const core = { CE: 'sales', RI: 'globalMarket', Claim: 'claims', Operation: 'management' } as const

export function leaderScore(e: Employee) {
  const a = e.attributes
  const d = 0.7 * a[core[e.department]] + 0.3 * a.expertise
  return clamp(0.55 * a.management + 0.30 * d + 0.15 * a.loyalty + (e.isDepartmentHead ? modifier(e, 'leaderScore') : 0))
}

export function getDepartmentLeaderSummary(s: GameState, dept: Department) {
  const team = s.employees.filter(e => e.department === dept)
  const head = team.find(e => e.isDepartmentHead)
  const leader = head && present(head) ? head : undefined
  const needsCover = head || s.company.actingDepartments?.includes(dept)
  const deputy = leader || !needsCover ? undefined : team.filter(present).sort((a,b) => rankIndex(b) - rankIndex(a))[0]
  const acting = leader ?? deputy
  const scoreL = acting ? leaderScore(acting) : null
  const delta = (scoreL ?? 50) - 50
  const factor = leader ? 1 : 0.7
  return {
    leaderId: head?.id ?? null, deputyId: deputy?.id ?? null,
    mode: leader ? 'leader' as const : deputy ? 'deputy' as const : 'vacant' as const,
    scoreL, efficiencyE: acting ? 1 + delta / 200 * factor : 0.90,
    dailyMoodDelta: clamp(delta / 25, -2, 2) * factor,
  }
}
