import type { Attribute, ClientSize, Department, DepartmentTasks, RevenueSource } from '../engine/types'
import { employees } from './employees'
import { industries, industryOrder } from './industries'
import { traits } from './traits'
import { floors } from './office'
import { equipment } from './equipment'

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
  challenge: { cash: 2_200_000, closePenalty: 0.02 },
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
    rent, overhead, personnelCostBps, cashWarningMonths: 2,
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
  opportunities: { firstMonthCount: 4, initialRemainingDays: 45, min: 1, max: 2, base: 1, perReputation: 0.006, perCE: 0.15,
    lifetimeDays: 80, earlyMonths: 6, renewalLeadDays: 30, lateRenewalPenalty: 0.2 },
  service: { good: 70, poor: 50, trustGain: 4, trustLoss: 3, reputationGain: 1 },
  complexity: [0.8, 2],
  monthlyService: ['maintenance', 'administration'],
  workload: {
    CE: { acquisition: 18, interview: 20, proposal: 30, confirmation: 10,
      renewal: 20, maintenance: 2.6, consulting: 40 },
    RI: { riskReview: 20, marketContact: 35, negotiation: 25 },
    Claim: { ordinaryClaim: 40, majorClaim: 160 },
    Operation: { placementCheck: 15, policyCheck: 20, administration: 3.5,
      commissionCheck: 10, correction: 20 },
  } satisfies { [D in Department]: Record<DepartmentTasks[D], number> },
  weights: {
    CE: { sales: 0.45, expertise: 0.25, globalMarket: 0.15, loyalty: 0.10, management: 0.05 },
    RI: { globalMarket: 0.45, expertise: 0.30, sales: 0.10, loyalty: 0.10, management: 0.05 },
    Claim: { claims: 0.45, expertise: 0.30, globalMarket: 0.10, loyalty: 0.10, management: 0.05 },
    Operation: { management: 0.45, expertise: 0.30, loyalty: 0.15, claims: 0.10 },
    management: { management: 0.55, expertise: 0.30, loyalty: 0.15 },
  } satisfies Record<Department | 'management', Partial<Record<Attribute, number>>>,
  career: { raiseBps: 350, efficiencyPerRank: 0.025, mentorExp: 0.25, mentorQuality: 6 },
  staff: {
    attributeRange: [1, 100], scoreRange: [0, 100], baseWU: 11.15, maxWU: 25, wuDecimals: 2,
    abilityBase: 0.5, abilityFactor: 0.01, moraleBase: 0.7, moraleFactor: 0.006,
    fatigueFactor: -0.005, maxLoad: 1.5, fatiguePerLoad: 6, recovery: 5,
    restThreshold: 85, restRecovery: 20, moraleRecovery: 0.15, overloadPenalty: 0.6,
    fatigueThreshold: 50, moraleFatiguePenalty: 0.025, lowMorale: 35, overtimeCutoff: 20,
    expPerWU: 0.2, expPerPoint: 100, monthlyGrowthCap: 2, candidatesPerMonth: 6, hiringCostBps: 5000,
  },
  traits,
  traitLimits: { wu: [0.75, 1.3], frictionReduction: 0.4, monthlyMorale: 4, expBonus: 0.3, chanceBonus: 0.15 },
  team: { chance: 0.009, claimSpeed: 0.08, brokerageBps: 8 },
  renewalPlans: {
    defend_price: { chance: 0.04, trust: 3, margin: 9000, work: 2 },
    risk_engineering: { chance: 0.025, trust: 5, margin: 10000, work: 8 },
    restructure_market: { chance: 0.055, trust: -3, margin: 9100, work: 7 },
  },
  negotiation: {
    conservative_panel: { chance: 0.06, priceBps: 100, brokerageBps: -20, win: 1, loss: 0 },
    aggressive_terms: { chance: -0.08, priceBps: -250, brokerageBps: 40, win: 2, loss: -2 },
    capacity_push: { chance: 0.1, priceBps: 400, brokerageBps: -40, win: 0, loss: -1 },
  },
  success: {
    new: { range: [0.15, 0.95], base: 0.165, skill: 0.005, reputation: 0.003, quality: 0.002 },
    renewal: { range: [0.1, 0.98], base: 0.18, trust: 0.004, skill: 0.002, quality: 0.002 },
    capacity: { range: [0.15, 0.95], base: 0.15, skill: 0.006, market: 0.002 },
    error: { range: [0.01, 0.25], base: 0.2, quality: -0.002 },
  },
  quality: { range: [0, 100], moraleCenter: 50, morale: 0.15, fatigue: -0.2, maxBonus: 20 },
  claims: { ordinaryDays: 15, majorDays: 60, penaltyIntervalDays: 5, latePenalty: 2, maxPenalty: 12,
    trustByMinQuality: [[85, 10], [70, 6], [50, 2], [30, -5], [0, -10]] },
  equipment,
  equipmentLimits: { efficiencyBonus: 0.25, qualityBonus: 10, stackCoffeeRecovery: false },
  office: { activeFloor: 1, seats: floors[1].cap, expandedSeats: floors[2].cap, expansionCost: floors[2].cost, expandedRent: rent + floors[2].rent },
  unlocks: {
    level2: { employees: 8, reputation: 55, postExpansionReserveMonths: 3 },
    level3: { employees: 12, reputation: 70, positiveCumulativeProfitMonths: 3 },
  },
  events: { dailyBase: 0.08, riskCenter: 20, riskFactor: 0.001, range: [0.02, 0.25],
    highSkill: 75, minIntervalDays: 5, cooldownDays: 30, pendingLimit: 3, defaultWeight: 1,
    riOverload: 1.2, overworkFatigue: 70, loyalTrust: 85, semiconductorReputation: 45 },
} as const
