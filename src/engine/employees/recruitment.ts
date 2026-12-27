import { recordMilestone } from './milestones'
import { attendanceDefaults } from './attendance'
import { transition } from '../tasks/taskMachine'
import { releaseEmployee } from '../tasks/delegation'
import { balance as b } from '../../data/balance'
import { candidatePool as pool } from '../../data/employees'
import type { Employee, Attribute, Department, GameState, Trait } from '../types'
import { training, supports } from '../brokerage'
import { attributes } from './attributes'
import { employeeName } from './names'
import { validTraits, modifier } from './traits'
import { check, purchase, rate } from '../economy/ledger'
import { freeSeat } from '../progression/floors'

export { freeSeat }

export const newHire = { ...attendanceDefaults, owedArrears: 0, arrearsSinceDay: null, arrearsDays: 0, enduredArrears: false,
  rank: 'assistant' as const, experience: 0, isDepartmentHead: false,
  fatigue: b.initial.fatigue, morale: b.initial.morale, exp: 0, growthThisMonth: 0,
  forcedRestDay: null, floorId: 1 }

export function refreshCandidates(s: GameState, next: () => number) {
  const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]!
  const traits = Object.keys(b.traits) as Trait[]
  const used = new Set([...s.employees, ...s.resignedEmployees, ...s.candidates].map(e => e.name))
  s.candidates = Array.from({ length: b.staff.candidatesPerMonth }, () => {
    const values = Object.fromEntries(attributes.map(a =>
      [a, pool.minAbility + Math.floor(next() * (1 + pool.maxAbility - pool.minAbility))])) as Record<Attribute, number>
    const trait = pick(traits)
    const pair = [trait, pick(traits)]
    const profile = { trait, traits: next() < 0.25 && validTraits(pair) ? pair : [trait] }
    const mean = Object.values(values).reduce((a, n) => a + n, 0) / attributes.length
    const salary = Math.round(mean * pool.salaryPerPoint * modifier(profile, 'salaryBps', 10000) / 10000)
    const id = 'candidate-' + s.nextSequence++
    return { ...training(values), id, name: employeeName(id, s.initialSeed, used), attributes: values, ...profile, salary }
  })
}

export function hire(s: GameState, id: string, department: Department, commandId: string) {
  check(!s.company.hiringFreeze, 'Hiring frozen')
  const candidate = s.candidates.find(c => c.id === id)
  const seat = freeSeat(s)
  check(candidate && seat, 'Candidate or seat unavailable')
  purchase(s, commandId, 'recruitment', rate(candidate.salary, b.staff.hiringCostBps))
  const focus = supports(department, candidate.specialty) ? {} : training(candidate.attributes, department)
  const employee: Employee = { ...candidate, baseSalary: candidate.salary, ...focus, ...newHire, department, ...seat, hiredDay: s.gameDay, careerMilestones: [] }
  recordMilestone(employee, s.gameDay, 'hired')
  s.employees.push(employee)
  s.candidates = s.candidates.filter(c => c !== candidate)
}

export function reassignOrFire(s: GameState, id: string, department?: Department, involuntary = false) {
  const e = s.employees.find(x => x.id === id)
  check(e, 'Unknown employee')
  if (!department) {
    if (involuntary) {
      for (const item of s.equipment) if ('employeeId' in item && item.employeeId === id) item.employeeId = ''
      s.events.pending = s.events.pending.filter(event => !event.targetEmployeeIds.includes(id))
      s.events.priorityQueue = s.events.priorityQueue.filter(event => !event.targetEmployeeIds.includes(id))
    }
    check(!s.equipment.some(i => 'employeeId' in i && i.employeeId === id), 'Reassign workstation first')
    check(![...s.events.pending, ...s.events.priorityQueue].some(event =>
      event.targetEmployeeIds.includes(id)), 'Pending employee decision')
    if (e.isDepartmentHead) (s.company.actingDepartments ??= []).push(e.department)
    Object.assign(e, { employmentStatus: 'resigned', resignedDay: s.gameDay, seatId: '', floorId: 0, isDepartmentHead: false })
    s.resignedEmployees.push(e)
    s.employees = s.employees.filter(x => x !== e)
  } else {
    if (department === e.department) return
    e.isDepartmentHead = false
    e.department = department
    if (!supports(department, e.specialty)) Object.assign(e, training(e.attributes, department))
  }
  releaseEmployee(s, e, true)
  if (!s.employees.length) {
    for (const task of s.tasks) if (!('closedDay' in task)) transition(task, { status: 'cancelled', closedDay: s.gameDay })
    s.pendingServiceRequests = []
  }
  for (const c of s.clients) if (c.taskForce.includes(id)) {
    c.taskForce = c.taskForce.length === 2 ? [] : c.taskForce.filter(member => member !== id)
  }
}
