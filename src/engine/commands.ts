import { check, post, rate } from './economy/ledger'
import { previewSalaryCut, previewLayoff, previewSellEquipment, repayEmployee, syncCrisis, type CutRate } from './economy/survival'
import { reassignOrFire } from './employees/recruitment'
import { modifier } from './employees/traits'
import { clamp } from './employees/attributes'
import { startAbsence } from './employees/attendance'
import { activity } from './events/activity'
import { present, restoreOwner } from './tasks/delegation'
import type { GameState, PlacedOfficeItem, Rotation, Specialty, RenewalStrategy, RiStance, Department, EventOptionId, GameSpeed, Installation, Priority } from './types'
import type { BonusPolicy } from '../data/career'
import type { DecorId, Floor } from '../data/office'

export type GameCommand = { commandId: string } & (
  | { type: 'setCeoName'; ceoName: string }
  | { type: 'appointHead'; employeeId: string; department: Department }
  | { type: 'removeHead'; department: Department }
  | { type: 'cutSalaries'; rate: CutRate }
  | { type: 'restoreSalaries' }
  | { type: 'toggleHiringFreeze'; enabled: boolean }
  | { type: 'layoffEmployee'; employeeId: string }
  | { type: 'sellEquipment'; equipmentId: string }
  | { type: 'grantPaidLeave'; employeeId: string }
  | { type: 'grantSpotRaiseOrBonus'; employeeId: string; mode: 'raise' | 'bonus' }
  | { type: 'assignBackupContact'; clientId: string; employeeId: string | null }
  | { type: 'reassignClientOwner'; clientId: string; employeeId: string }
  | { type: 'EXPAND_FLOOR'; floor: 2 | 3 | 4 }
  | { type: 'ASSIGN_EMPLOYEE_FLOOR'; employeeId: string; floor: Floor }
  | { type: 'placeOfficeItem'; item: PlacedOfficeItem }
  | { type: 'moveOfficeItem'; itemId: string; floor: Floor; x: number; y: number }
  | { type: 'rotateOfficeItem'; itemId: string; rotation?: Rotation }
  | { type: 'buyDecor' | 'PURCHASE_DECOR'; decorId: DecorId; floor: Floor }
  | { type: 'PROMOTE_EMPLOYEE'; employeeId: string }
  | { type: 'ASSIGN_DEPARTMENT_HEAD'; employeeId: string; department: Department }
  | { type: 'SET_ANNUAL_BONUS_POLICY'; policy: BonusPolicy }
  | { type: 'startNewGame'; seed: number; companyName: string; ceoName?: string; difficulty?: import('./types').Difficulty }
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
    check(['normal', 'warning'].includes(s.company.crisisStage), 'Bonuses frozen')
    if (!post(s, { kind: 'spotBonus', sourceId: id, day: s.gameDay,
      transactionKey: `spot-bonus:${id}:d${s.gameDay}`, amount: rate(e.salary, 3000) })) return
    syncCrisis(s)
  } else {
    check(mode === 'raise', 'Invalid compensation')
    const key = `raise:${id}:${s.gameDay}`
    if (s.processedCommandIds.includes(key)) return
    const salary = Math.round(e.salary * 1.08 / 500) * 500
    check(Number.isSafeInteger(salary) && salary > 0, 'Invalid salary')
    s.processedCommandIds.push(key)
    e.baseSalary += salary - e.salary
    e.salary = salary
  }
  e.salarySatisfaction = clamp(e.salarySatisfaction + (mode === 'bonus' ? 12 : 18))
  e.morale = clamp(e.morale + (mode === 'bonus' ? 10 * modifier(e, 'bonusMood', 1) : 8))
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

type SurvivalCommand = Extract<GameCommand, {
  type: 'cutSalaries' | 'restoreSalaries' | 'toggleHiringFreeze' | 'layoffEmployee' | 'sellEquipment'
}>

export function survivalCommand(s: GameState, cmd: SurvivalCommand) {
  const day = s.gameDay
  switch (cmd.type) {
    case 'cutSalaries': {
      const preview = previewSalaryCut(s, cmd.rate)
      check(!preview.cooldownDays, 'Salary cut cooldown')
      for (const row of preview.employees) {
        const e = employee(s, row.employeeId)
        e.salary = row.salary
        e.morale = row.morale
        e.attributes.loyalty = row.loyalty
      }
      s.company.lastSalaryCutDay = day
      break
    }
    case 'restoreSalaries':
      for (const e of s.employees) e.salary = e.baseSalary
      break
    case 'toggleHiringFreeze':
      check(typeof cmd.enabled === 'boolean', 'Invalid hiring freeze')
      s.company.hiringFreeze = cmd.enabled
      break
    case 'layoffEmployee': {
      const e = employee(s, cmd.employeeId)
      const { severance, affordable } = previewLayoff(s, e.id)
      check(affordable, 'Insufficient cash for severance and arrears')
      check(post(s, { kind: 'severance', sourceId: e.id, amount: severance, day,
        transactionKey: 'severance:' + e.id }), 'Duplicate severance')
      repayEmployee(s, e)
      reassignOrFire(s, e.id, undefined, true)
      for (const other of s.employees) other.morale = clamp(other.morale - 5 * modifier(other, 'crisisLoss', 1))
      break
    }
    case 'sellEquipment': {
      const { equipmentId } = cmd
      const { salvage } = previewSellEquipment(s, equipmentId)
      check(post(s, { kind: 'equipmentSale', sourceId: equipmentId, amount: salvage, day,
        transactionKey: 'equipmentSale:' + equipmentId }), 'Duplicate sale')
      s.equipment = s.equipment.filter(i => i.id !== equipmentId)
      s.office.placedItems = s.office.placedItems.filter(i => i.kind !== 'equipment' || i.refId !== equipmentId)
      break
    }
  }
}
