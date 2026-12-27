import type { Candidate, Department } from '../engine/types'

export const employees = [
  { id: 'S001', specialty: 'semiconductor', specialtyProficiency: 1.1, name: 'Annie Chen', department: 'CE', salary: 70_000, trait: 'T02', traits: ['T02'],
    attributes: { sales: 75, expertise: 59, globalMarket: 67, claims: 57, loyalty: 67, management: 47 } },
  { id: 'S002', specialty: 'pd_bi', specialtyProficiency: 1.1, name: 'Ethan Lin', department: 'RI', salary: 75_000, trait: 'T04', traits: ['T04'],
    attributes: { sales: 47, expertise: 71, globalMarket: 73, claims: 73, loyalty: 59, management: 52 } },
  { id: 'S003', specialty: 'major_complex', specialtyProficiency: 1.1, name: 'Michelle Wang', department: 'Claim', salary: 75_000, trait: 'T06', traits: ['T06'],
    attributes: { sales: 47, expertise: 79, globalMarket: 71, claims: 77, loyalty: 69, management: 55 } },
  { id: 'S004', specialty: 'policy_audit', specialtyProficiency: 1.1, name: 'Olivia Huang', department: 'Operation', salary: 50_000, trait: 'T07', traits: ['T07'],
    attributes: { sales: 35, expertise: 62, globalMarket: 46, claims: 58, loyalty: 60, management: 82 } },
] as const satisfies readonly (Candidate & { department: Department })[]

export const candidatePool = { minAbility: 35, maxAbility: 90, salaryPerPoint: 1110 } as const
