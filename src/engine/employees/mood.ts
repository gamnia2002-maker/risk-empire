import type { Employee, GameState } from '../types'
import { clamp } from './attributes'

export const retentionRisk = (e: Employee) => clamp(100 - e.morale + (75 - e.salarySatisfaction) * 0.5)

export function deriveEmployeeMood(e: Employee, s: GameState) {
  if (retentionRisk(e) >= 70 || e.morale < 28) return 'resignation_risk'
  if (e.fatigue >= 85) return 'burnout'
  if (e.salarySatisfaction < 45) return 'salary_unhappy'
  if (e.delegationPressure >= 60 || e.morale < 45) return 'frustrated'
  if (e.fatigue >= 65) return 'tired'
  if (s.tasks.some(t => t.status === 'inProgress' && (t.priority <= 1 || t.type === 'majorClaim') &&
    t.assignedEmployeeIds.includes(e.id))) return 'focused'
  return e.morale >= 80 && e.fatigue < 50 ? 'happy' : 'calm'
}

export const isAbnormalMood = (mood: ReturnType<typeof deriveEmployeeMood>) =>
  !['focused', 'happy', 'calm'].includes(mood)
