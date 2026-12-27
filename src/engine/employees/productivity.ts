import { balance } from '../../data/balance'
import type { Employee, Equipment, Task } from '../types'
import { rankIndex } from './career'
import { modifier } from './traits'
import { clamp, gainExperience, roundWU, skill } from './attributes'

const { staff: f, equipment: eq, quality: q } = balance
export function dailyCapacity(e: Employee, task?: Task, equipment: Equipment[] = []) {
  if (e.employmentStatus !== 'active' || e.attendanceStatus !== 'present') return 0
  const isDocument = task?.department === 'Operation'
  const shared = isDocument || task?.department === 'Claim' ? modifier(e.trait, 'documentAndClaimWU', 1) : 1
  const multiplier = modifier(e.trait, 'allWU', task ? modifier(e.trait, task.type + 'WU',
    isDocument ? modifier(e.trait, 'operationWU', shared) : shared) : 1)
  let bonus = 0
  for (const item of equipment) {
    if (isDocument && item.type === 'dualMonitor' && item.employeeId === e.id) bonus += eq.dualMonitor.documentBonus
    if (isDocument && item.type === 'itSystem') bonus += eq.itSystem.operationBonus
    if (task?.type === 'majorClaim' && item.type === 'claimRoom') bonus += eq.claimRoom.majorClaimBonus
    if (task?.placementId && (task.department === 'CE' || task.department === 'RI') &&
      item.type === 'meetingRoom') bonus += eq.meetingRoom.ceRiCollaborationBonus
  }
  return roundWU(Math.min(f.maxWU, f.baseWU * (1 + rankIndex(e) * balance.career.efficiencyPerRank) * (f.abilityBase + f.abilityFactor * skill(e)) *
    (f.moraleBase + f.moraleFactor * e.morale) * (1 + f.fatigueFactor * e.fatigue) *
    (1 + Math.min(bonus, balance.equipmentLimits.efficiencyBonus)) * clamp(multiplier, ...balance.traitLimits.wu)))
}

export function quality(e: Employee, task: Task, equipment: Equipment[]) {
  let bonus = task.qualityModifier
  const shared = modifier(e.trait, 'documentAndClaimQuality')
  if (task.department === 'Operation') bonus += modifier(e.trait, 'documentQuality', shared)
  if (task.department === 'Claim') bonus += modifier(e.trait, 'claimQuality', shared)
  if (task.type === 'majorClaim' && equipment.some(i => i.type === 'claimRoom')) bonus += eq.claimRoom.majorQuality
  return clamp(skill(e) + q.morale * (e.morale - q.moraleCenter) + q.fatigue * e.fatigue + Math.min(q.maxBonus, bonus))
}

export function updateEmployee(e: Employee, day: number, demandRatio: number, work: number,
  equipment: Equipment[] = [], mentor: boolean | number = false) {
  const load = clamp(demandRatio, 0, f.maxLoad)
  const recovery = equipment.some(i => i.type === 'coffeeBar') ? eq.coffeeBar.recovery : 1
  const ergonomic = equipment.some(i => i.type === 'ergonomic' && i.employeeId === e.id)
  const stress = (ergonomic ? eq.ergonomic.workloadFatigue : 1) * (e.trait === 'T11' ? balance.traits.T11.workloadFatigue : 1)
  const resting = e.forcedRestDay === day
  e.morale = clamp(e.morale + f.moraleRecovery - f.overloadPenalty * Math.max(0, load - 1) -
    f.moraleFatiguePenalty * Math.max(0, e.fatigue - f.fatigueThreshold))
  e.fatigue = clamp(e.fatigue + (resting ? -f.restRecovery : f.fatiguePerLoad * load * stress - f.recovery * recovery))
  if (e.fatigue >= f.restThreshold) e.forcedRestDay = day + 1
  else if (resting) e.forcedRestDay = null
  gainExperience(e, work, Number(mentor) * (balance.traits.T12.teammateExp - 1))
}
