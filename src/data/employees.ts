import type { Candidate, Department } from '../engine/types'

export const employees = [
  { id: 'S001', specialty: 'semiconductor', specialtyProficiency: 1.1, name: '林柏翰', department: 'CE', salary: 70_000, trait: 'T02',
    attributes: { BD: 75, INS: 65, NEG: 65, ANA: 50, REL: 75, OPS: 45, TEAM: 60, LEAD: 45 } },
  { id: 'S002', specialty: 'pd_bi', specialtyProficiency: 1.1, name: '吳彥廷', department: 'RI', salary: 75_000, trait: 'T04',
    attributes: { BD: 40, INS: 72, NEG: 78, ANA: 70, REL: 60, OPS: 55, TEAM: 58, LEAD: 45 } },
  { id: 'S003', specialty: 'major_complex', specialtyProficiency: 1.1, name: '陳薇安', department: 'Claim', salary: 75_000, trait: 'T06',
    attributes: { BD: 35, INS: 78, NEG: 68, ANA: 80, REL: 70, OPS: 55, TEAM: 68, LEAD: 50 } },
  { id: 'S004', specialty: 'policy_audit', specialtyProficiency: 1.1, name: '黃佳敏', department: 'Operation', salary: 50_000, trait: 'T07',
    attributes: { BD: 30, INS: 60, NEG: 40, ANA: 65, REL: 45, OPS: 82, TEAM: 72, LEAD: 45 } },
] as const satisfies readonly (Candidate & { department: Department })[]

export const surnames = [...'林陳王李張黃吳蔡楊許鄭謝洪郭曾邱']
export const givenNames = ['雅婷','承翰','品妤','子涵','志遠','家豪','柏宇','佳穎','思齊','明哲','育瑄','昱安','佩珊','怡君','韋廷','冠霖']
export const candidatePool = { minAbility: 35, maxAbility: 90, salaryPerPoint: 1000 } as const
