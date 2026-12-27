import { balance as b } from '../../data/balance'
import type { Candidate, Department, Employee, GameState, Task, Trait } from '../types'
import { clamp, skill } from './attributes'

export const exclusions: [Trait, Trait][] = [
  ['T16','T24'], ['T08','T23'], ['T15','T22'], ['T09','T11'], ['T01','T02'],
]
export function validTraits(traits: Trait[]) {
  return traits.length <= 2 && new Set(traits).size === traits.length &&
    traits.every(t => Object.hasOwn(b.traits, t)) && !exclusions.some(pair => pair.every(t => traits.includes(t)))
}

type Profile = Pick<Candidate, 'trait' | 'traits'>
export function hasTrait(e: Profile, trait: Trait) {
  return e.traits.includes(trait)
}

function value(trait: Trait | null, key: string) {
  const values: Record<string, number | string> = trait ? b.traits[trait] : {}
  const n = values[key]
  return typeof n === 'number' ? n : undefined
}

export function modifier(e: Profile | Trait | null, key: string, fallback = 0): number {
  if (!e || typeof e === 'string') return value(e, key) ?? fallback
  return value(e.trait, key) ?? value(e.traits[1] ?? null, key) ?? fallback
}

export function workMultiplier(e: Employee, task?: Task) {
  return e.traits.reduce((factor, t) => {
    const shared = task?.department === 'Operation' || task?.department === 'Claim'
      ? modifier(t, 'documentAndClaimWU', 1) : 1
    return factor * modifier(t, 'allWU', task ? modifier(t, task.type + 'WU',
      task.department === 'Operation' ? modifier(t, 'operationWU', shared) : shared) : 1)
  }, 1)
}

export function teamEffects(team: Employee[], department: Department) {
  let friction = 1, morale = 0
  for (const e of team) if (e.department === department) {
    friction *= modifier(e, 'frictionWeight', 1)
    morale += modifier(e, 'monthlyMorale')
  }
  return { friction: Math.max(1 - b.traitLimits.frictionReduction, friction),
    morale: Math.min(b.traitLimits.monthlyMorale, morale) }
}

// Only contributors count. Weight skill by work, count each contributor's trait once.
export function contributors(s: GameState, task: Task, key: 'newChance' | 'renewalChance' | 'capacityChance') {
  const seen = new Set<string>()
  let ability = 0, bonus = 0
  for (const c of task.contributions) {
    const e = s.employees.find(x => x.id === c.employeeId)
    ability += (e ? skill(e, task.department) : c.quality) * c.wu
    if (!seen.has(c.employeeId)) bonus += modifier(e ?? null, key)
    seen.add(c.employeeId)
  }
  return { ability: ability / (task.completedWU || 1), bonus: clamp(bonus, -1, b.traitLimits.chanceBonus) }
}
