import type { Department, EventOptionId, GameSpeed, Installation, Priority } from './types'

export type GameCommand = { commandId: string } & (
  | { type: 'startNewGame'; seed: number; companyName: string }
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
