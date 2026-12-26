import { balance as b } from '../../data/balance'
import { check, profitSince, purchase } from '../economy/ledger'
import { monthlyExpenses } from '../economy/payroll'
import type { GameState } from '../types'

const { office, unlocks: { level2, level3 } } = b
const canAfford = (s: GameState) =>
  s.company.cash >= office.expansionCost + monthlyExpenses(s, true) * level2.postExpansionReserveMonths

export function expandOffice(s: GameState, floorId: number, id: string) {
  check(floorId === 1 && !s.office.expanded && s.progression.expansionUnlocked && canAfford(s), 'Cannot expand')
  purchase(s, id, 'expansion', office.expansionCost)
  s.office.expanded = true
  const floor = s.office.floors[0]
  for (let i = office.seats + 1; i <= office.expandedSeats; i++) {
    floor.seatIds.push('seat-' + i)
    floor.slotIds.push(`desk-${i}`)
  }
}

export function updateUnlocks(s: GameState) {
  const progress = s.progression
  if (progress.level === 1 && s.employees.length >= level2.employees &&
    s.company.reputation >= level2.reputation && canAfford(s)) {
    progress.level = 2
    progress.expansionUnlocked = true
  }
  const since = s.gameDay - level3.positiveCumulativeProfitMonths * b.time.daysPerMonth
  if (since >= 0 && progress.level === 2 && s.employees.length >= level3.employees &&
    s.company.reputation >= level3.reputation && profitSince(s, since) > 0) {
    progress.level = 3
    progress.specializationAchievement = true
  }
}
