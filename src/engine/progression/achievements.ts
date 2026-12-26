import type { AchievementId } from '../../data/achievements'
import { equipment } from '../../data/equipment'
import { gameMonth } from '../clock'
import { mentorshipPairs } from '../employees/career'
import type { GameState } from '../types'

export function evaluateAchievements(s: GameState) {
  const unlocked = new Set(s.achievements.map(a => a.id))
  function award(id: AchievementId, eligible: () => boolean) {
    if (!unlocked.has(id) && eligible()) {
      s.achievements.push({ id, unlockedDay: s.gameDay, unlockedMonth: gameMonth(s.gameDay) })
      unlocked.add(id)
    }
  }
  award('first_hitech', () => s.clients.some(c => c.industry === 'semiconductor' && c.activePolicyIds.length > 0))
  award('major_claim_hero', () => s.tasks.some(t => t.type === 'majorClaim' && t.status === 'completed'))
  for (const floor of [2, 3, 4] as const) award(`unlock_${floor}f`, () => s.office.unlockedFloors.includes(floor))
  award('lv5_broker', () => s.progression.level >= 5)
  award('annual_profit', () => s.annualReviews.some(r => r.netProfit >= 1_000_000))
  award('mentorship_pioneer', () => mentorshipPairs(s).length > 0)
  award('zero_backlog', () => s.zeroBacklogStreakDays >= 90)
  award('full_equipment', () => Object.keys(equipment).every(type => s.equipment.some(e => e.type === type)))
  award('task_force_win', () => s.taskForceWins > 0)
  award('renewal_fortress', () => {
    const decisions = s.policies.filter(p => p.status === 'expired').length
    return decisions >= 5 && s.policies.filter(p => p.term > 1).length / decisions >= 0.85
  })
}
