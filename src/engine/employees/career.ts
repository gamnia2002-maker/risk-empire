import { recordMilestone } from './milestones'
import { ranks, levels } from '../../data/career'
import { balance } from '../../data/balance'
import { check, rate } from '../economy/ledger'
import type { Employee, GameState, Department } from '../types'

export const rankIndex = (e: Employee) => ranks.findIndex(r => r.id === e.rank)
export const nextRank = (e: Employee) => ranks[rankIndex(e) + 1]

export function promote(s: GameState, id: string) {
  const e = s.employees.find(x => x.id === id)
  check(e, '找不到員工')
  const next = nextRank(e)
  check(next && e.experience >= next.experience, '尚未符合升遷條件')
  e.rank = next.id
  recordMilestone(e, s.gameDay, 'promoted', next.id)
  e.baseSalary += rate(e.baseSalary, balance.career.raiseBps)
  e.salary += rate(e.salary, balance.career.raiseBps)
}

export function appoint(s: GameState, id: string, department: Department) {
  const team = s.employees.filter(e => e.department === department)
  const head = team.find(e => e.id === id && e.rank === 'department_head')
  check(head, '須由該部門的主管職級員工擔任')
  if (s.company.actingDepartments) s.company.actingDepartments = s.company.actingDepartments.filter(d => d !== department)
  if (!head.isDepartmentHead) recordMilestone(head, s.gameDay, 'appointed_leader', department)
  for (const e of team) e.isDepartmentHead = e.id === id
}

export function mentorshipPairs(s: GameState) {
  const mentors = s.employees.filter(e => e.attendanceStatus === 'present' && rankIndex(e) >= 2)
  return s.employees.flatMap(e => {
    if (rankIndex(e) >= 2) return []
    const mentor = mentors.find(m => m.department === e.department)
    return mentor ? [{ mentorId: mentor.id, juniorId: e.id, department: e.department }] : []
  })
}

export function evaluateCompanyLevel(s: GameState) {
  const actual = { staff: s.employees.filter(e => e.employmentStatus === 'active').length, cash: s.company.cash, reputation: s.company.reputation,
    heads: new Set(s.employees.filter(e => e.isDepartmentHead).map(e => e.department)).size }
  const checklist = (target: typeof levels[number]) =>
    (Object.keys(actual) as (keyof typeof actual)[]).map(key =>
      ({ key, actual: actual[key], required: target[key], met: actual[key] >= target[key] }))
  const current = [...levels].reverse().find(l => checklist(l).every(x => x.met)) ?? levels[0]
  const next = levels.at(current.level)
  return { level: current.level, name: current.name, next: next?.name ?? null, checklist: next ? checklist(next) : [] }
}
