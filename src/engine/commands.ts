import { check, post, rate } from './economy/ledger'
import { clamp } from './employees/attributes'
import { startAbsence } from './employees/attendance'
import { activity } from './events/activity'
import { present, restoreOwner } from './tasks/delegation'
import type { GameState, Specialty, RenewalStrategy, RiStance, Department, EventOptionId, GameSpeed, Installation, Priority } from './types'
import type { BonusPolicy } from '../data/career'
import type { DecorId, Floor } from '../data/office'

export type GameCommand = { commandId: string } & (
  | { type: 'grantPaidLeave'; employeeId: string }
  | { type: 'grantSpotRaiseOrBonus'; employeeId: string; mode: 'raise' | 'bonus' }
  | { type: 'assignBackupContact'; clientId: string; employeeId: string | null }
  | { type: 'reassignClientOwner'; clientId: string; employeeId: string }
  | { type: 'EXPAND_FLOOR'; floor: 2 | 3 | 4 }
  | { type: 'ASSIGN_EMPLOYEE_FLOOR'; employeeId: string; floor: Floor }
  | { type: 'PURCHASE_DECOR'; decorId: DecorId; floor: Floor }
  | { type: 'PROMOTE_EMPLOYEE'; employeeId: string }
  | { type: 'ASSIGN_DEPARTMENT_HEAD'; employeeId: string; department: Department }
  | { type: 'SET_ANNUAL_BONUS_POLICY'; policy: BonusPolicy }
  | { type: 'startNewGame'; seed: number; companyName: string; difficulty?: import('./types').Difficulty }
  | { type: 'assignSpecialty'; employeeId: string; specialty: Specialty }
  | { type: 'assignTaskForce'; clientId: string; employeeIds: string[] }
  | { type: 'setRenewalStrategy'; clientId: string; strategy: RenewalStrategy }
  | { type: 'setRiNegotiation'; clientId: string; stance: RiStance }
  | { type: 'setSpeed'; speed: GameSpeed }
  | { type: 'togglePause' }
  | { type: 'hireEmployee'; candidateId: string; department: Department }
  | { type: 'fireEmployee'; employeeId: string }
  | { type: 'assignEmployeeDepartment'; employeeId: string; department: Department }
  | { type: 'setDepartmentPriority'; department: Department; priority: Priority }
  | { type: 'buyEquipment'; floorId: number; installation: Installation }
  | { type: 'assignWorkstation'; equipmentId: string; employeeId: string }
  | { type: 'expandOffice'; floorId: number }
  | { type: 'resolveEvent'; eventInstanceId: string; optionId: EventOptionId; employeeId?: string }
  | { type: 'setReducedMotion'; enabled: boolean }
)

function employee(s: GameState, id: string) {
  const e = s.employees.find(x => x.id === id && x.employmentStatus === 'active')
  check(e, 'Unknown employee')
  return e
}

export function grantPaidLeave(s: GameState, id: string) {
  const e = employee(s, id)
  if (e.attendanceStatus === 'on_leave' && e.absenceStartDay === s.gameDay) return
  check(present(e), 'Employee unavailable')
  startAbsence(s, e, 'on_leave', 1, 'nextShift')
  e.fatigue = clamp(e.fatigue - 18)
  e.morale = clamp(e.morale + 8)
  e.delegationPressure = clamp(e.delegationPressure - 15)
  activity(s, 'paid_leave', id)
}

export function grantSpotRaiseOrBonus(s: GameState, id: string, mode: 'raise' | 'bonus') {
  const e = employee(s, id)
  if (mode === 'bonus') {
    if (!post(s, { kind: 'spotBonus', sourceId: id, day: s.gameDay,
      transactionKey: `spot-bonus:${id}:d${s.gameDay}`, amount: rate(e.salary, 3000) })) return
    if (s.company.cash < 0 && s.company.status === 'operating') {
      s.company.status = 'crisis'
      s.company.crisisSinceDay = s.gameDay
    }
  } else {
    check(mode === 'raise', 'Invalid compensation')
    const key = `raise:${id}:${s.gameDay}`
    if (s.processedCommandIds.includes(key)) return
    const salary = Math.round(e.salary * 1.08 / 500) * 500
    check(Number.isSafeInteger(salary) && salary > 0, 'Invalid salary')
    s.processedCommandIds.push(key)
    e.salary = salary
  }
  e.salarySatisfaction = clamp(e.salarySatisfaction + (mode === 'bonus' ? 12 : 18))
  e.morale = clamp(e.morale + (mode === 'bonus' ? 10 : 8))
  activity(s, mode, id)
}

export function assignBackupContact(s: GameState, clientId: string, id: string | null) {
  const c = s.clients.find(x => x.id === clientId && x.status !== 'lost')
  check(c && (id === null || (id !== c.primaryOwnerId && employee(s, id))), 'Invalid backup')
  c.backupOwnerId = id
}

export function reassignClientOwner(s: GameState, clientId: string, id: string) {
  const c = s.clients.find(x => x.id === clientId && x.status !== 'lost')
  const e = employee(s, id)
  check(c && present(e) && e.department === 'CE', 'Invalid owner')
  c.primaryOwnerId = id
  if (c.backupOwnerId === id) c.backupOwnerId = null
  restoreOwner(s, c)
}
