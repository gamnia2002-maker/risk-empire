import type { Specialty, RenewalStrategy, RiStance, Department, EventOptionId, GameSpeed, Installation, Priority } from './types'
import type { BonusPolicy } from '../data/career'
import type { DecorId, Floor } from '../data/office'

export type GameCommand = { commandId: string } & (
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
  | { type: 'resolveEvent'; eventInstanceId: string; optionId: EventOptionId }
  | { type: 'setReducedMotion'; enabled: boolean }
)
