import { balance as b } from '../../data/balance'
import { candidatePool as pool, givenNames, surnames } from '../../data/employees'
import type { Attribute, Department, GameState, Trait } from '../types'
import { training, supports } from '../brokerage'
import { attributes } from './attributes'
import { modifier } from './traits'
import { check, purchase, rate } from '../economy/ledger'
import { transition } from '../tasks/taskMachine'
import { freeSeat } from '../progression/floors'

export { freeSeat }

export const newHire = { rank: 'assistant' as const, experience: 0, isDepartmentHead: false,
  fatigue: b.initial.fatigue, morale: b.initial.morale, exp: 0, growthThisMonth: 0,
  forcedRestDay: null, floorId: 1 }

export function refreshCandidates(s: GameState, next: () => number) {
  const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]!
  const traits = Object.keys(b.traits) as Trait[]
  s.candidates = Array.from({ length: b.staff.candidatesPerMonth }, () => {
    const values = Object.fromEntries(attributes.map(a =>
      [a, pool.minAbility + Math.floor(next() * (1 + pool.maxAbility - pool.minAbility))])) as Record<Attribute, number>
    const trait = pick(traits)
    const mean = Object.values(values).reduce((a, n) => a + n, 0) / attributes.length
    const salary = Math.round(mean * pool.salaryPerPoint * modifier(trait, 'salaryBps', 10000) / 10000)
    const id = 'candidate-' + s.nextSequence++
    return { ...training(values), id, name: pick(surnames) + pick(givenNames), attributes: values, trait, salary }
  })
}

export function hire(s: GameState, id: string, department: Department, commandId: string) {
  const candidate = s.candidates.find(c => c.id === id)
  const seat = freeSeat(s)
  check(candidate && seat, 'Candidate or seat unavailable')
  purchase(s, commandId, 'recruitment', rate(candidate.salary, b.staff.hiringCostBps))
  const focus = supports(department, candidate.specialty) ? {} : training(candidate.attributes, department)
  s.employees.push({ ...candidate, ...focus, ...newHire, department, ...seat, hiredDay: s.gameDay })
  s.candidates = s.candidates.filter(c => c !== candidate)
}

export function reassignOrFire(s: GameState, id: string, department?: Department) {
  const e = s.employees.find(x => x.id === id)
  check(e, 'Unknown employee')
  if (!department) {
    check(!s.equipment.some(i => 'employeeId' in i && i.employeeId === id), 'Reassign workstation first')
    check(![...s.events.pending, ...s.events.priorityQueue].some(event =>
      event.targetEmployeeIds.includes(id)), 'Pending employee decision')
    s.employees = s.employees.filter(x => x !== e)
  } else {
    if (department === e.department) return
    e.isDepartmentHead = false
    e.department = department
    if (!supports(department, e.specialty)) Object.assign(e, training(e.attributes, department))
  }
  for (const c of s.clients) if (c.taskForce.includes(id)) {
    c.taskForce = c.taskForce.length === 2 ? [] : c.taskForce.filter(member => member !== id)
  }
  for (const t of s.tasks) if (t.assignedEmployeeIds.includes(id)) transition(t, { status: 'queued' })
}
