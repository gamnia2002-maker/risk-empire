import { balance as b } from '../../data/balance'
import type { Department, Employee, GameState, Task, Trait } from '../types'
import { clamp, skill } from './attributes'

export function modifier(trait: Trait | null, key: string, fallback = 0) {
  const values: Record<string, number | string> = trait ? b.traits[trait] : {}
  const n = values[key]
  return typeof n === 'number' ? n : fallback
}

export function teamEffects(team: Employee[], department: Department) {
  const count = team.filter(e => e.department === department && e.trait === 'T08').length
  return {
    friction: Math.max(1 - b.traitLimits.frictionReduction, b.traits.T08.frictionWeight ** count),
    morale: Math.min(b.traitLimits.monthlyMorale, count * b.traits.T08.monthlyMorale),
  }
}

// Only contributors count. Weight skill by work, count each contributor's trait once.
export function contributors(s: GameState, task: Task, key: 'newChance' | 'renewalChance' | 'capacityChance') {
  const seen = new Set<string>()
  let ability = 0, bonus = 0
  for (const c of task.contributions) {
    const e = s.employees.find(x => x.id === c.employeeId)
    ability += (e ? skill(e, task.department) : c.quality) * c.wu
    if (!seen.has(c.employeeId)) bonus += modifier(e?.trait ?? null, key)
    seen.add(c.employeeId)
  }
  return { ability: ability / (task.completedWU || 1), bonus: clamp(bonus, -1, b.traitLimits.chanceBonus) }
}
