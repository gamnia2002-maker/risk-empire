import { expect, it } from 'vitest'
import { getEmployeeAppearance } from '../../src/data/appearance'
import { INTERACTION_LINES } from '../../src/data/interactions'
import { applyCommand, createInitialState } from '../../src/engine/simulation'
import { OfficeController } from '../../src/renderer/controller'
import { distance } from '../../src/renderer/isometric'
import { useUI } from '../../src/state/uiStore'
import { useGame } from '../../src/state/gameStore'

it('keeps encounters local, temporary, capped and independent of game state', () => {
  const game = createInitialState(37)
  const original = structuredClone(game)
  const c = new OfficeController()
  c.syncState(game)
  const counts = new Map<string, number>()
  const seen = new Set<number>()
  for (let frame = 0; frame < 1400; frame++) {
    const before = c.actors.map(({ x, y }) => ({ x, y }))
    c.advance(0.1)
    expect(c.conversations.length).toBeLessThanOrEqual(2)
    c.actors.forEach((a, i) => expect(distance(before[i]!, a)).toBeLessThanOrEqual(0.261))
    for (const chat of c.conversations) {
      expect(chat.until).toBeGreaterThan(c.time)
      if (seen.has(chat.until)) continue
      seen.add(chat.until)
      const a = c.actors.find((a) => a.id === chat.speaker)!
      const b = c.actors.find((a) => a.id === chat.listener)!
      expect(a.pose).toBe('walking')
      expect(distance(a, b)).toBeLessThanOrEqual(1.6)
      expect(INTERACTION_LINES).toContain(chat.line)
      expect(chat.until - c.time).toBeGreaterThanOrEqual(2)
      expect(chat.until - c.time).toBeLessThanOrEqual(4)
      for (const id of [a.id, b.id]) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
  }
  expect(seen.size).toBeGreaterThan(0)
  expect(Math.max(...counts.values())).toBeLessThanOrEqual(2)
  expect(game).toEqual(original)
  game.gameDay++
  c.syncState(game)
  for (let frame = 0; frame < 640 && !c.conversations.length; frame++) c.advance(0.1)
  const speaker = c.conversations[0]!.speaker
  game.employees.find((e) => e.id === speaker)!.attendanceStatus = 'sick_leave'
  c.syncState(game)
  expect(c.conversations.some((chat) => chat.speaker === speaker)).toBe(false)
})

it('keeps appearance through desk changes and redirects walks after placement', () => {
  const game = createInitialState(77)
  const c = new OfficeController()
  c.syncState(game)
  const actor = c.actors[0]!
  expect(actor.appearance).toEqual(getEmployeeAppearance(actor.id, 77))
  game.employees[0]!.seatId = 'seat-5'
  const decorated = applyCommand(game, { type: 'buyDecor', decorId: 'plants', floor: 1, commandId: 'buy' })
  const item = decorated.office.placedItems[0]!
  const moved = applyCommand(decorated, {
    type: 'moveOfficeItem',
    itemId: item.id,
    floor: 1,
    x: 5,
    y: 6,
    commandId: 'move',
  })
  c.syncState(moved)
  expect(c.actors[0]!.appearance).toEqual(actor.appearance)
  expect(c.grid.walkable({ x: 5, y: 6 })).toBe(false)
  expect(c.grid.walkable(item)).toBe(true)
})

it.each([0, 1, 3] as const)('restores speed %i after layout drafts and nested dialogs', (speed) => {
  const game = createInitialState(1)
  game.speed = speed
  useGame.setState({ game })
  useUI.setState({ layoutDraft: {} })
  expect(useGame.getState().game.speed).toBe(0)
  useUI.setState({ layoutDraft: { itemId: 'desk' }, decision: 'event' })
  useUI.setState({ decision: null })
  expect(useGame.getState().game.speed).toBe(0)
  useUI.setState({ layoutDraft: null })
  expect(useGame.getState().game.speed).toBe(speed)
})
