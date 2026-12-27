import { balance } from '../../data/balance'
import { floors } from '../../data/office'
import type { GameState } from '../types'
import { rate } from './ledger'

export function monthlyRent(s: GameState, expanded = s.office.expanded) {
  return s.office.unlockedFloors.reduce<number>((sum, n) => sum + floors[n].rent, balance.finance.rent) +
    (expanded && !s.office.expanded ? floors[2].rent : 0)
}

export function monthlyExpenses(s: GameState, expanded = s.office.expanded) {
  const salaries = s.employees.filter(e => e.employmentStatus === 'active').reduce((a, e) => a + e.salary, 0)
  return salaries + rate(salaries, balance.finance.personnelCostBps) + balance.finance.overhead +
    monthlyRent(s, expanded) +
    s.equipment.reduce((a, e) => a + balance.equipment[e.type].maintenance, 0)
}
