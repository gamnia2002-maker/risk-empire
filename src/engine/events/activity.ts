import type { ActivityType, GameState } from '../types'

export function activity(s: GameState, type: ActivityType, targetId: string, params: Record<string, string> = {}) {
  const feed = s.recentOfficeActivities
  const prior = feed.find(a => a.day === s.gameDay && a.type === type && a.targetId === targetId)
  if (prior) prior.params = params
  else {
    feed.push({ type, targetId, params, day: s.gameDay })
    if (feed.length > 80) feed.shift()
  }
}
