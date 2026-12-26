import type { EquipmentType } from '../engine/types'

export const equipment = {
  ergonomic: { name: '人體工學工作站', cost: 25_000, maintenance: 500, capacity: 1, workloadFatigue: 0.95 },
  dualMonitor: { name: '雙螢幕工作站', cost: 40_000, maintenance: 800, capacity: 1, documentBonus: 0.08 },
  coffeeBar: { name: '咖啡吧', cost: 80_000, maintenance: 3000, capacity: 8, limit: 2, recovery: 1.1 },
  itSystem: { name: '高速資訊系統', cost: 180_000, maintenance: 8000, capacity: 'Operation', limit: 1, operationBonus: 0.15 },
  meetingRoom: { name: '專業會議室', cost: 250_000, maintenance: 5000, capacity: 4, limit: 1, ceRiCollaborationBonus: 0.08 },
  claimRoom: { name: '理賠戰情室', cost: 350_000, maintenance: 10_000, capacity: 4, limit: 1, majorClaimBonus: 0.15, majorQuality: 5 },
} satisfies Record<EquipmentType, Record<string, number | string>>
