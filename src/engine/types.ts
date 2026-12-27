import type { Rank, BonusPolicy } from '../data/career'
import type { Floor, DecorId } from '../data/office'
import type { Specialty, renewalLabels, negotiationLabels } from '../data/specialties'
export type { Specialty }
export type RenewalStrategy = keyof typeof renewalLabels
export type RiStance = keyof typeof negotiationLabels
export type GameSpeed = 0 | 1 | 3
export type Department = 'CE' | 'RI' | 'Claim' | 'Operation'
export type Attribute = 'sales' | 'expertise' | 'globalMarket' | 'claims' | 'loyalty' | 'management'
export type Trait = 'T01' | 'T02' | 'T03' | 'T04' | 'T05' | 'T06'
  | 'T07' | 'T08' | 'T09' | 'T10' | 'T11' | 'T12'
  | 'T13' | 'T14' | 'T15' | 'T16' | 'T17' | 'T18' | 'T19' | 'T20' | 'T21' | 'T22' | 'T23' | 'T24'
export type Industry = 'semiconductor' | 'logistics' | 'renewables' | 'manufacturing'
export type ClientSize = 'small' | 'medium' | 'large'
export type PolicyLine = 'property' | 'marine' | 'liability' | 'engineering'
export type Money = number // safe integer NT$
export type BasisPoints = number // integer, 10_000 = 100%

export interface Candidate {
  specialty: Specialty
  specialtyProficiency: number
  id: string
  name: string
  attributes: Record<Attribute, number>
  traits: Trait[]
  trait: Trait | null
  salary: Money
}

export type CareerMilestone = {
  day: number
  kind: 'hired' | 'promoted' | 'appointed_leader' | 'major_claim' | 'survived_crisis'
  detail?: string
}

export interface Employee extends Candidate {
  baseSalary: Money
  owedArrears: Money
  arrearsSinceDay: number | null
  arrearsDays: number
  enduredArrears: boolean
  employmentStatus: 'active' | 'resigned'
  attendanceStatus: 'present' | 'on_leave' | 'sick_leave' | 'forced_rest'
  absenceStartDay: number | null
  absenceEndDay: number | null
  resignedDay: number | null
  salarySatisfaction: number
  delegationPressure: number
  delegationExperience: number
  lastDelegationDay: number | null
  department: Department
  hiredDay: number
  careerMilestones: CareerMilestone[]
  fatigue: number
  morale: number
  rank: Rank
  experience: number
  isDepartmentHead: boolean
  exp: number
  growthThisMonth: number
  forcedRestDay: number | null
  floorId: number
  seatId: string
}

export interface Client {
  companyNameZh: string
  companyNameEn: string
  shortNameZh: string
  shortNameEn: string
  nameGenerationVersion: number
  primaryOwnerId: string | null
  backupOwnerId: string | null
  activeDelegateId: string | null
  handoverStatus: 'normal' | 'delegated' | 'pendingHandover' | 'needsOwner'
  monthlyDelegationTrustPenalty: number
  taskForce: string[]
  renewalStrategy: RenewalStrategy | null
  riNegotiation: RiStance | null
  id: string
  name: string
  industry: Industry
  size: ClientSize
  trust: number
  activePolicyIds: [] | [string]
  status: 'prospect' | 'active' | 'lost'
}

export interface Opportunity {
  decidedDay?: number
  id: string
  clientId: string
  createdDay: number
  expiresDay: number
  status: 'open' | 'won' | 'lost' | 'expired'
  difficulty: number
  quality: number
  successModifier: number
}

export interface Policy {
  decidedDay?: number
  id: string
  clientId: string
  term: number
  lines: [PolicyLine, ...PolicyLine[]]
  premium: Money
  commissionBps: BasisPoints
  startDay: number
  expiryDay: number
  status: 'proposal' | 'active' | 'expired' | 'declined' | 'cancelled'
  clientConfirmed: boolean
  insurerConfirmed: boolean
  operationConfirmed: boolean
  placementId: string | null
  commissionStatus: 'pending' | 'recognizedBeforeStart' | 'recognized'
  renewalTaskId: string | null
}

export interface Placement {
  id: string
  policyId: string
  term: number
  kind: 'facultative' | 'treaty'
  mandateId: string
  incomeEligible: boolean
  cededPremium: Money
  brokerageBps: BasisPoints
  status: 'requested' | 'negotiating' | 'confirmed' | 'failed'
  operationConfirmed: boolean
}

export interface DepartmentTasks {
  CE: 'acquisition' | 'interview' | 'proposal' | 'confirmation' | 'renewal' | 'maintenance' | 'consulting'
  RI: 'riskReview' | 'marketContact' | 'negotiation'
  Claim: 'ordinaryClaim' | 'majorClaim'
  Operation: 'placementCheck' | 'policyCheck' | 'administration' | 'commissionCheck' | 'correction'
}
export type TaskType = DepartmentTasks[Department]
export type Priority = 0 | 1 | 2 | 3 | 4
export const taskTransitions = {
  queued: ['inProgress', 'cancelled'],
  inProgress: ['queued', 'waiting', 'completed', 'cancelled'],
  waiting: ['queued', 'completed', 'cancelled'],
  completed: [],
  cancelled: [],
} as const
export type TaskStatus = keyof typeof taskTransitions
type TaskAssignment = {
  [D in Department]: { department: D; type: DepartmentTasks[D] }
}[Department]

export type Task = TaskAssignment & {
  id: string
  caseId: string
  clientId: string
  policyId: string | null
  placementId: string | null
  priority: Priority
  createdDay: number
  sequence: number
  dueDay: number
  complexity: number
  requiredWU: number
  completedWU: number
  contributions: { employeeId: string; wu: number; quality: number }[]
  serviceCall?: boolean
  returnToOwner?: boolean
  delegateId?: string
  delegationK?: number
  delegationEffectsApplied?: boolean
  assignedEmployeeIds: string[]
  qualityModifier: number
  successModifier: number
  agreedFee?: Money
  revenueBps?: BasisPoints
} & (
  | { status: 'queued' | 'inProgress' }
  | { status: 'waiting'; reason: 'client' | 'insurer' | 'market' | 'documents' | 'delay'; reviewDay: number }
  | { status: 'completed' | 'cancelled'; closedDay: number }
)

export type RevenueSource =
  | { kind: 'new' | 'renewal'; policyId: string; term: number }
  | { kind: 'brokerage'; placementId: string }
  | { kind: 'fee'; serviceId: string }

export type Receivable = {
  id: string
  source: RevenueSource
  revenueKey: string
  amount: Money
  recognizedDay: number
  dueDay: number
} & (
  | { status: 'open' }
  | { status: 'collected' | 'writtenOff'; settlementKey: string; settledDay: number }
)

export type LedgerEntry = Readonly<{
  transactionKey: string
  day: number
  amount: Money
} & (
  | { kind: 'revenue' | 'collection' | 'writeOff'; receivableId: string }
  | { kind: 'personnelCost'; sourceId: string; grossPayroll?: Money }
  | { kind: 'equipmentSale' | 'severance' | 'arrearsRepayment' | 'spotBonus' | 'payroll' | 'rent' | 'overhead' | 'maintenance'
      | 'recruitment' | 'equipment' | 'floorExpansion' | 'decor' | 'annualBonus' | 'expansion' | 'eventExpense' | 'eventIncome'; sourceId: string }
  | { kind: 'reversal'; reversesKey: string }
)>

type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
export type OfficeDecision = 'firefighter_burnout_complaint' | 'resigned_client_reassignment'
export type ActivityType = typeof import('../data/events').officeActivityTypes[number]
export type EventTemplateId = OfficeDecision | `E0${Digit}` | `E1${0 | Digit}` | `E2${0 | Digit}` | `E3${0 | Digit}` | `E4${0 | 1 | 2}`
export type EventOptionId = 'A' | 'B' | 'C'
export type EventEffect =
  | { code: 'CASH' | 'REP' | 'RISK' | 'MKT' | 'CULT'; delta: number }
  | { code: 'TR' | 'MOR' | 'FAT' | 'WU' | 'PP' | 'quality' | 'delayDays'
      | 'restDays' | 'recheckDays' | 'salaryBps' | 'revenueBps' | 'agreedFee'
      targetId: string; delta: number }

interface EventContext {
  eventInstanceId: string
  templateId: EventTemplateId
  caseId: string | null
  major: boolean
  targetClientId: string | null
  targetEmployeeIds: string[]
  targetDepartmentIds: Department[]
  targetTaskIds: string[]
  createdDay: number
  dueDay: number | null
}
export type PendingEvent = EventContext & {
  status: 'queued' | 'pending'
  selectedOptionId: null
  resolvedEffects: []
  resolvedDay: null
}
export type EventHistory = EventContext & {
  status: 'resolved'
  selectedOptionId: EventOptionId
  resolvedEffects: EventEffect[]
  resolvedDay: number
}
export type GameEvent = PendingEvent | EventHistory

export type Workstation = 'ergonomic' | 'dualMonitor'
export type SharedEquipment = 'coffeeBar' | 'itSystem' | 'meetingRoom' | 'claimRoom'
export type EquipmentType = Workstation | SharedEquipment
export type EquipmentSlotId = `desk-${number}` | 'coffee-1' | 'coffee-2' | Exclude<SharedEquipment, 'coffeeBar'>
export type Installation =
  | { type: Workstation; slotId: `desk-${number}`; employeeId: string }
  | { type: 'coffeeBar'; slotId: 'coffee-1' | 'coffee-2' }
  | { [K in Exclude<SharedEquipment, 'coffeeBar'>]: { type: K; slotId: K } }[Exclude<SharedEquipment, 'coffeeBar'>]
export type Equipment = Installation & { id: string; floorId: number; purchasedDay: number }

export type Rotation = 0 | 90 | 180 | 270
export type PlacementErrorCode = 'OUT_OF_BOUNDS' | 'FLOOR_LOCKED' | 'ENTRANCE_BLOCKED' | 'TILE_OCCUPIED'
  | 'SEAT_BLOCKED' | 'DISCONNECTS_OFFICE' | 'ITEM_NOT_FOUND'
export interface PlacedOfficeItem {
  id: string
  kind: 'equipment' | 'decor'
  itemType: EquipmentType | DecorId
  floor: Floor
  x: number
  y: number
  rotation: Rotation
  refId: string
}

export interface OfficeFloor {
  id: number
  status: 'active' | 'locked'
  seatIds: string[]
  slotIds: EquipmentSlotId[]
  departments: Department[]
}
export interface UnlockState {
  level: 1 | 2 | 3 | 4 | 5
  expansionUnlocked: boolean
  specializationAchievement: boolean
  branches: { department: Department; focus: Industry | PolicyLine; floorId: number }[]
}

export type Difficulty = 'standard' | 'challenge'
export type GameOptions = { ceoName?: string; companyName?: string; difficulty?: Difficulty }
export interface AnnualReviewSnapshot {
  reputation?: number
  year: number
  revenue: Money
  expenses: Money
  netProfit: Money
  renewalRate: number
  conversionRate: number
  headcount: number
  companyLevel: number
  activeClients: number
  cashEnd: Money
  departmentKpis: Record<Department, { headcount: number; completedTasks: number }>
}

export interface GameState {
  achievements: { id: import('../data/achievements').AchievementId; unlockedDay: number; unlockedMonth: number }[]
  annualReviews: AnnualReviewSnapshot[]
  reviewLedgerStart: number
  zeroBacklogStreakDays: number
  taskForceWins: number
  initialSeed: number
  rngState: number
  gameDay: number
  nextSequence: number
  speed: GameSpeed
  resumeSpeed: 1 | 3
  company: {
    actingDepartments?: Department[]
    ceoName: string
    crisisStage: 'normal' | 'warning' | 'bonus_freeze' | 'arrears' | 'exodus'
    negativeCashDays: number
    hiringFreeze: boolean
    lastSalaryCutDay: number | null
    everHadArrears: boolean
    difficulty: Difficulty
    name: string
    cash: Money
    liabilities: Money
    reputation: number
    marketRelationship: number
    culture: number
    operationalRisk: number
    marketMultiplier: number
    crisisSinceDay: number | null
    status: 'operating' | 'crisis' | 'bankrupt'
  }
  departmentPriorities: Record<Department, Priority>
  resignedEmployees: Employee[]
  pendingServiceRequests: { clientId: string; taskId: string; createdDay: number }[]
  recentOfficeActivities: { type: ActivityType; targetId: string; day: number; params: Record<string, string> }[]
  employees: Employee[]
  candidates: Candidate[]
  clients: Client[]
  opportunities: Opportunity[]
  policies: Policy[]
  placements: Placement[]
  tasks: Task[]
  events: {
    pending: PendingEvent[]
    priorityQueue: PendingEvent[]
    history: EventHistory[]
    cooldownUntil: Partial<Record<EventTemplateId, number>>
  }
  ledger: readonly LedgerEntry[]
  receivables: Receivable[]
  equipment: Equipment[]
  annualBonusPolicy: BonusPolicy
  lastBonusPolicy: BonusPolicy | null
  office: {
    placedItems: PlacedOfficeItem[]
    unlockedFloors: Floor[]
    headcountCap: number
    decor: { decorId: DecorId; floor: Floor }[]
    id: string
    expanded: boolean
    floors: [OfficeFloor & { id: 1; status: 'active' }, ...OfficeFloor[]]
  }
  progression: UnlockState
  processedCommandIds: string[]
  settings: { reducedMotion: boolean; locale: 'zh-TW' | 'en' }
}

export const SAVE_SCHEMA_VERSION = 7
export const SCHEMA_VERSION = SAVE_SCHEMA_VERSION
export interface SavePayload extends GameState {
  schemaVersion: typeof SCHEMA_VERSION
  gameVersion: string
  saveId: string
  revision: number
}
