import { balance } from '../../data/balance'
import type { DecorId, Floor } from '../../data/office'
import { check } from '../economy/ledger'
import type { EquipmentType, GameState, PlacedOfficeItem, PlacementErrorCode, Rotation } from '../types'

type Tile = { x: number; y: number }
type Target = Tile & { floor: Floor; ignoreItemId?: string }
type Result = { ok: true } | { ok: false; code: PlacementErrorCode }
const size = 13
const index = ({ x, y }: Tile) => y * size + x
const entrance = index({ x: 6, y: 12 })

// Same zone order and desk offsets as officeGrid. Larger floors pass their actual seat count.
export function getFloorSeatTiles(expanded: boolean, floor: Floor,
  count: number = expanded ? balance.office.expandedSeats : balance.office.seats) {
  const offsets = [[1,2], [3,floor === 2 ? 4 : 2], [1,4], [3,4], [2,2], [2,4], [4,2]] as const
  return Array.from({ length: count }, (_, i) => {
    const [dx, dy] = offsets[Math.floor(i / 4)]!
    const x = 1 + (i % 2) * 6 + dx
    const y = 1 + (i % 4 < 2 ? 0 : 6) + dy
    return { x, y, interaction: { x, y: y - 1 } }
  })
}

export function validatePlacement(s: GameState, { floor, x, y, ignoreItemId }: Target): Result {
  if (![x,y].every(n => Number.isInteger(n) && n >= 0 && n < size)) return { ok: false, code: 'OUT_OF_BOUNDS' }
  const level = s.office.floors.find(f => f.id === floor && f.status === 'active')
  if (!level || !s.office.unlockedFloors.includes(floor)) return { ok: false, code: 'FLOOR_LOCKED' }
  if (x === 6 && y >= 11) return { ok: false, code: 'ENTRANCE_BLOCKED' }
  const seats = getFloorSeatTiles(s.office.expanded, floor, level.seatIds.length)
  const blocked = new Set(seats.map(index))
  const target = index({ x, y })
  if (blocked.has(target)) return { ok: false, code: 'SEAT_BLOCKED' }
  for (const item of s.office.placedItems)
    if (item.floor === floor && item.id !== ignoreItemId) blocked.add(index(item))
  if (blocked.has(target)) return { ok: false, code: 'TILE_OCCUPIED' }
  blocked.add(target)

  const queue = [entrance]
  const seen = new Set(queue)
  function visit(n: number) {
    if (n < 0 || n >= size * size || blocked.has(n) || seen.has(n)) return
    seen.add(n)
    queue.push(n)
  }
  for (const n of queue) {
    if (n % size > 0) visit(n - 1)
    if (n % size < size - 1) visit(n + 1)
    visit(n - size)
    visit(n + size)
  }
  return seats.every(seat => seen.has(index(seat.interaction)))
    ? { ok: true } : { ok: false, code: 'DISCONNECTS_OFFICE' }
}

export function findDefaultPlacement(s: GameState, floor: Floor, preferred?: Tile): Tile {
  if (preferred && validatePlacement(s, { ...preferred, floor }).ok) return { ...preferred }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const result = validatePlacement(s, { floor, x, y })
    if (result.ok) return { x, y }
    if (result.code === 'FLOOR_LOCKED') throw new Error(result.code)
  }
  throw new Error('DISCONNECTS_OFFICE')
}

const slots = {
  ergonomic: { x: 2, y: 3 }, dualMonitor: { x: 8, y: 3 }, coffeeBar: { x: 0, y: 5 },
  itSystem: { x: 12, y: 8 }, meetingRoom: { x: 11, y: 0 }, claimRoom: { x: 0, y: 9 },
  artWall: { x: 3, y: 0 }, sofa: { x: 6, y: 12 }, plants: { x: 12, y: 6 },
  reception: { x: 10, y: 12 }, trophies: { x: 0, y: 2 }, lamp: { x: 7, y: 0 },
} satisfies Record<EquipmentType | DecorId, Tile>

const decorRef = (d: GameState['office']['decor'][number]) => `decor_${d.decorId}_f${d.floor}`

export function syncDefaultPlacedItems(s: GameState) {
  const items = s.office.placedItems
  function add(kind: PlacedOfficeItem['kind'], itemType: PlacedOfficeItem['itemType'], refId: string,
    floor: Floor, preferred = slots[itemType]) {
    if (items.some(i => i.kind === kind && i.refId === refId)) return
    const tile = findDefaultPlacement(s, floor, preferred)
    items.push({ id: kind + ':' + refId, kind, itemType, refId, floor, ...tile, rotation: 0 })
  }
  for (const e of s.equipment)
    add('equipment', e.type, e.id, e.floorId as Floor, e.slotId === 'coffee-2' ? { x: 0, y: 6 } : slots[e.type])
  for (const d of s.office.decor) add('decor', d.decorId, decorRef(d), d.floor)
}

export function checkOfficeItem(s: GameState, item: PlacedOfficeItem) {
  const result = validatePlacement(s, { floor: item.floor, x: item.x, y: item.y, ignoreItemId: item.id })
  if (!result.ok) throw new Error(result.code)
  check([0,90,180,270].includes(item.rotation), 'Invalid rotation')
  check(item.kind === 'equipment' ? s.equipment.some(e => e.id === item.refId && e.type === item.itemType)
    : s.office.decor.some(d => decorRef(d) === item.refId && d.decorId === item.itemType), 'ITEM_NOT_FOUND')
}

export function placeOfficeItem(s: GameState, item: PlacedOfficeItem) {
  checkOfficeItem(s, item)
  const existing = s.office.placedItems.find(i => i.id === item.id || (i.kind === item.kind && i.refId === item.refId))
  if (!existing) s.office.placedItems.push({ ...item })
  else {
    check(existing.id === item.id && existing.kind === item.kind && existing.refId === item.refId, 'TILE_OCCUPIED')
    Object.assign(existing, item)
  }
}

function lookup(s: GameState, itemId: string) {
  const item = s.office.placedItems.find(i => i.id === itemId)
  check(item, 'ITEM_NOT_FOUND')
  return item
}

export function moveOfficeItem(s: GameState, itemId: string, floor: Floor, x: number, y: number) {
  placeOfficeItem(s, { ...lookup(s, itemId), floor, x, y })
}

export function rotateOfficeItem(s: GameState, itemId: string, rotation?: Rotation) {
  const item = lookup(s, itemId)
  placeOfficeItem(s, { ...item, rotation: rotation ?? ((item.rotation + 90) % 360 as Rotation) })
}
