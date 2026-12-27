import { balance as b } from '../../data/balance'
import { evaluateCompanyLevel } from '../employees/career'
import { expandFloor } from './floors'
import { check, profitSince } from '../economy/ledger'
import { monthlyExpenses } from '../economy/payroll'
import type { GameState } from '../types'

const { office, unlocks: { level2, level3 } } = b
const canAfford = (s: GameState) =>
  s.company.cash >= office.expansionCost + monthlyExpenses(s, true) * level2.postExpansionReserveMonths

export function expandOffice(s: GameState, floorId: number) {
  check(floorId === 1 && !s.office.expanded && s.progression.expansionUnlocked && canAfford(s), 'Cannot expand')
  expandFloor(s, 2)
}

export function updateUnlocks(s: GameState) {
  const progress = s.progression
  progress.level = evaluateCompanyLevel(s).level
  if (!progress.expansionUnlocked && s.employees.filter(e => e.employmentStatus === 'active').length >= level2.employees &&
    s.company.reputation >= level2.reputation && canAfford(s)) {
    progress.expansionUnlocked = true
  }
  const since = s.gameDay - level3.positiveCumulativeProfitMonths * b.time.daysPerMonth
  if (since >= 0 && progress.expansionUnlocked && !progress.specializationAchievement && s.employees.filter(e => e.employmentStatus === 'active').length >= level3.employees &&
    s.company.reputation >= level3.reputation && profitSince(s, since) > 0) {
    progress.specializationAchievement = true
  }
}
