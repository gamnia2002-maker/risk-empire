import type { Trait } from '../engine/types'

export const traits = {
  T01: { name: '商機獵人', acquisitionWU: 1.2, newChance: 0.08, renewalChance: -0.04 },
  T02: { name: '客戶守護者', renewalWU: 1.15, renewalChance: 0.08, acquisitionWU: 0.9 },
  T03: { name: '國際市場人脈', marketContactWU: 1.15, capacityChance: 0.08, salaryBps: 11500 },
  T04: { name: '談判高手', negotiationWU: 1.2, capacityChance: 0.05 },
  T05: { name: '條款專家', documentAndClaimQuality: 12, documentAndClaimWU: 0.9 },
  T06: { name: '重大理賠專家', majorClaimWU: 1.3, claimQuality: 10, ordinaryClaimWU: 0.95 },
  T07: { name: '流程優化者', operationWU: 1.2, documentQuality: 8 },
  T08: { name: '團隊潤滑劑', frictionWeight: 0.75, monthlyMorale: 2 },
  T09: { name: '完美主義者', documentAndClaimQuality: 15, documentAndClaimWU: 0.85 },
  T10: { name: '明星業務', newChance: 0.12, acquisitionWU: 1.15, salaryBps: 12500 },
  T11: { name: '工作狂', allWU: 1.2, workloadFatigue: 1.35 },
  T12: { name: '導師型人才', teammateExp: 1.2, allWU: 0.9 },
} satisfies Record<Trait, Record<string, number | string>>
