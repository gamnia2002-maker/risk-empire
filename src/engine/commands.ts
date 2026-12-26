import type { Specialty, RenewalStrategy, RiStance, Department, EventOptionId, GameSpeed, Installation, Priority } from './types'

export type GameCommand = { commandId: string } & (
  | { type: 'startNewGame'; seed: number; companyName: string }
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
