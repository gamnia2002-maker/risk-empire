import type {
  Attribute, Candidate, ClientSize, Department, DepartmentTasks, EquipmentType,
  Industry, PolicyLine, RevenueSource, Trait,
} from '../engine/types'

const employees = [
  { id: 'S001', name: 'Alex Lin', department: 'CE', salary: 70_000, trait: 'T02',
    attributes: { BD: 75, INS: 65, NEG: 65, ANA: 50, REL: 75, OPS: 45, TEAM: 60, LEAD: 45 } },
  { id: 'S002', name: 'Daniel Wu', department: 'RI', salary: 75_000, trait: 'T04',
    attributes: { BD: 40, INS: 72, NEG: 78, ANA: 70, REL: 60, OPS: 55, TEAM: 58, LEAD: 45 } },
  { id: 'S003', name: 'Vivian Chen', department: 'Claim', salary: 75_000, trait: 'T06',
    attributes: { BD: 35, INS: 78, NEG: 68, ANA: 80, REL: 70, OPS: 55, TEAM: 68, LEAD: 50 } },
  { id: 'S004', name: 'Jamie Huang', department: 'Operation', salary: 50_000, trait: 'T07',
    attributes: { BD: 30, INS: 60, NEG: 40, ANA: 65, REL: 45, OPS: 82, TEAM: 72, LEAD: 45 } },
] as const satisfies readonly (Candidate & { department: Department })[]

const industries = {
  semiconductor: { premium: 3_000_000, commissionBps: 1000, complexity: 1.5,
    riChance: 0.45, annualAccident: 0.18, majorShare: 0.25, lines: ['property', 'marine', 'engineering'] },
  logistics: { premium: 1_800_000, commissionBps: 1500, complexity: 1.2,
    riChance: 0.25, annualAccident: 0.35, majorShare: 0.15, lines: ['marine', 'liability'] },
  renewables: { premium: 2_400_000, commissionBps: 1200, complexity: 1.4,
    riChance: 0.4, annualAccident: 0.25, majorShare: 0.25, lines: ['engineering', 'property', 'liability'] },
  manufacturing: { premium: 1_500_000, commissionBps: 1500, complexity: 1,
    riChance: 0.15, annualAccident: 0.2, majorShare: 0.15, lines: ['property', 'liability', 'engineering'] },
} as const satisfies Record<Industry, {
  premium: number; commissionBps: number; complexity: number; riChance: number
  annualAccident: number; majorShare: number; lines: readonly PolicyLine[]
}>

const industryOrder = ['semiconductor', 'logistics', 'renewables', 'manufacturing'] as const
const daysPerMonth = 30
const monthsPerYear = 12
const rent = 60_000
const overhead = 40_000
const personnelCostBps = 1500
const salaries = employees.reduce((sum, employee) => sum + employee.salary, 0)
const fixedMonthlyExpenses = salaries + salaries * personnelCostBps / 10_000 + rent + overhead

export const balance = {
  time: { daysPerMonth, monthsPerYear, daysPerYear: daysPerMonth * monthsPerYear,
    daysPerStep: 1, secondsPerDay: { 1: 6, 3: 2 } },
  initial: {
    cash: 3_000_000, reputation: 45, marketRelationship: 40, culture: 65, operationalRisk: 20,
    receivables: 0, liabilities: 0, employees, morale: 75, fatigue: 10, fixedMonthlyExpenses,
    clients: Array.from({ length: 12 }, (_, i) => ({
      id: 'C' + String(i + 1).padStart(3, '0'),
      industry: industryOrder[i % industryOrder.length]!,
      size: 'medium', trust: 70, renewalInDays: 20 + i * daysPerMonth,
      commissionStatus: 'recognizedBeforeStart',
    } as const)),
    opportunityIndustries: industryOrder,
  },
  finance: {
    rent, overhead, personnelCostBps, cashWarningMonths: 2, crisisDays: 30,
    cededPremiumBps: 3000, brokerageBps: 500,
    receivableDays: { new: 30, renewal: 30, brokerage: 45, fee: 15 } satisfies Record<RevenueSource['kind'], number>,
  },
  industries,
  sizes: {
    small: { premium: 0.5, complexity: 0.8, weight: 0.35 },
    medium: { premium: 1, complexity: 1, weight: 0.5 },
    large: { premium: 2.5, complexity: 1.3, weight: 0.15 },
  } satisfies Record<ClientSize, { premium: number; complexity: number; weight: number }>,
  market: { initial: 1, min: 0.8, max: 1.3, largeMinReputation: 55, difficulty: [0, 0.2] },
  opportunities: { min: 2, max: 12, base: 2, perReputation: 0.03, perCE: 0.8,
    lifetimeDays: 45, earlyMonths: 6, renewalLeadDays: 30, lateRenewalPenalty: 0.2 },
  complexity: [0.8, 2],
  monthlyService: ['maintenance', 'administration'],
  workload: {
    CE: { acquisition: 20, interview: 20, proposal: 30, confirmation: 10,
      renewal: 35, maintenance: 5, consulting: 40 },
    RI: { riskReview: 20, marketContact: 35, negotiation: 25 },
    Claim: { ordinaryClaim: 40, majorClaim: 160 },
    Operation: { placementCheck: 15, policyCheck: 20, administration: 10,
      commissionCheck: 10, correction: 20 },
  } satisfies { [D in Department]: Record<DepartmentTasks[D], number> },
  weights: {
    CE: { BD: 0.3, REL: 0.2, INS: 0.2, NEG: 0.15, TEAM: 0.1, ANA: 0.05 },
    RI: { NEG: 0.3, INS: 0.25, ANA: 0.2, REL: 0.15, TEAM: 0.1 },
    Claim: { INS: 0.3, ANA: 0.25, NEG: 0.2, REL: 0.15, TEAM: 0.1 },
    Operation: { OPS: 0.4, INS: 0.25, ANA: 0.2, TEAM: 0.15 },
    management: { LEAD: 0.5, TEAM: 0.3, REL: 0.2 },
  } satisfies Record<Department | 'management', Partial<Record<Attribute, number>>>,
  staff: {
    attributeRange: [1, 100], scoreRange: [0, 100], baseWU: 10, maxWU: 25, wuDecimals: 2,
    abilityBase: 0.5, abilityFactor: 0.01, moraleBase: 0.7, moraleFactor: 0.006,
    fatigueFactor: -0.005, maxLoad: 1.5, fatiguePerLoad: 6, recovery: 5,
    restThreshold: 85, restRecovery: 20, moraleRecovery: 0.15, overloadPenalty: 0.6,
    fatigueThreshold: 50, moraleFatiguePenalty: 0.025, lowMorale: 35, overtimeCutoff: 20,
    expPerWU: 0.2, expPerPoint: 100, monthlyGrowthCap: 2, candidatesPerMonth: 6, hiringCostBps: 5000,
  },
  traits: {
    T01: { acquisitionWU: 1.2, newChance: 0.08, renewalChance: -0.04 },
    T02: { renewalWU: 1.15, renewalChance: 0.08, acquisitionWU: 0.9 },
    T03: { marketContactWU: 1.15, capacityChance: 0.08, salaryBps: 11500 },
    T04: { negotiationWU: 1.2, capacityChance: 0.05 },
    T05: { documentAndClaimQuality: 12, documentAndClaimWU: 0.9 },
    T06: { majorClaimWU: 1.3, claimQuality: 10, ordinaryClaimWU: 0.95 },
    T07: { operationWU: 1.2, documentQuality: 8 },
    T08: { frictionWeight: 0.75, monthlyMorale: 2 },
    T09: { documentAndClaimQuality: 15, documentAndClaimWU: 0.85 },
    T10: { newChance: 0.12, acquisitionWU: 1.15, salaryBps: 12500 },
    T11: { allWU: 1.2, workloadFatigue: 1.35 },
    T12: { teammateExp: 1.2, allWU: 0.9 },
  } satisfies Record<Trait, Record<string, number>>,
  traitLimits: { wu: [0.75, 1.3], frictionReduction: 0.4, monthlyMorale: 4, expBonus: 0.3, chanceBonus: 0.15 },
  success: {
    new: { range: [0.15, 0.95], base: 0.1, skill: 0.005, reputation: 0.003, quality: 0.002 },
    renewal: { range: [0.1, 0.98], base: 0.25, trust: 0.004, skill: 0.002, quality: 0.002 },
    capacity: { range: [0.15, 0.95], base: 0.15, skill: 0.006, market: 0.002 },
    error: { range: [0.01, 0.25], base: 0.2, quality: -0.002 },
  },
  quality: { range: [0, 100], moraleCenter: 50, morale: 0.15, fatigue: -0.2, maxBonus: 20 },
  claims: { ordinaryDays: 15, majorDays: 60, penaltyIntervalDays: 5, latePenalty: 2, maxPenalty: 12,
    trustByMinQuality: [[85, 10], [70, 6], [50, 2], [30, -5], [0, -10]] },
  equipment: {
    ergonomic: { cost: 25_000, maintenance: 500, capacity: 1, workloadFatigue: 0.95 },
    dualMonitor: { cost: 40_000, maintenance: 800, capacity: 1, documentBonus: 0.08 },
    coffeeBar: { cost: 80_000, maintenance: 3000, capacity: 8, limit: 2, recovery: 1.1 },
    itSystem: { cost: 180_000, maintenance: 8000, capacity: 'Operation', limit: 1, operationBonus: 0.15 },
    meetingRoom: { cost: 250_000, maintenance: 5000, capacity: 4, limit: 1, ceRiCollaborationBonus: 0.08 },
    claimRoom: { cost: 350_000, maintenance: 10_000, capacity: 4, limit: 1, majorClaimBonus: 0.15, majorQuality: 5 },
  } satisfies Record<EquipmentType, Record<string, number | 'Operation'>>,
  equipmentLimits: { efficiencyBonus: 0.25, qualityBonus: 10, stackCoffeeRecovery: false },
  office: { activeFloor: 1, seats: 8, expandedSeats: 16, expansionCost: 600_000, expandedRent: 100_000 },
  unlocks: {
    level2: { employees: 8, reputation: 55, postExpansionReserveMonths: 3 },
    level3: { employees: 12, reputation: 70, positiveCumulativeProfitMonths: 3 },
  },
  events: { dailyBase: 0.08, riskCenter: 20, riskFactor: 0.001, range: [0.02, 0.25],
    minIntervalDays: 5, cooldownDays: 30, pendingLimit: 3, defaultWeight: 1,
    riOverload: 1.2, overworkFatigue: 70, loyalTrust: 85, semiconductorReputation: 45 },
} as const
