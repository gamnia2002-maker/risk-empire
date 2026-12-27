import type { Floor, DecorId } from '../data/office'
import { balance } from '../data/balance'
import type { Department, EquipmentType, EquipmentSlotId } from '../engine/types'
import { key, type Point } from './isometric'

export const size = 13
export const zones = [
  { x: 1, y: 1, department: 'CE', name: '業務', accent: 0xc89844 },
  { x: 7, y: 1, department: 'RI', name: '再保', accent: 0x518998 },
  { x: 1, y: 7, department: 'Claim', name: '理賠', accent: 0xb56753 },
  { x: 7, y: 7, department: 'Operation', name: '營運', accent: 0x528572 },
] as const satisfies readonly (Point & { department: Department; name: string; accent: number })[]

export const zoneAt = (p: Point) =>
  zones.find((z) => Math.abs(p.x - z.x - 2) <= 2.5 && Math.abs(p.y - z.y - 2) <= 2.5)

export const coffee = { x: 1, y: 5 }
export const meeting = { x: 10, y: 1 }
export const breakSpots = [coffee, { x: 1, y: 3 }, { x: 1, y: 4 }, { x: 1, y: 6 }]
export const meetingSpots = [meeting, { x: 9, y: 1 }, { x: 11, y: 1 }, { x: 12, y: 1 }]

// Workstation anchors are defaults. Installed upgrades follow their assignee.
export const equipmentSlots = {
  ergonomic: { x: 2, y: 3 },
  dualMonitor: { x: 8, y: 3 },
  coffeeBar: { x: 0, y: 5 },
  itSystem: { x: 12, y: 8 },
  meetingRoom: { x: 11, y: 0 },
  claimRoom: { x: 0, y: 9 },
} satisfies Record<EquipmentType, Point>
export const pads = [
  { ...equipmentSlots.coffeeBar, slotId: 'coffee-1' },
  { x: 0, y: 6, slotId: 'coffee-2' },
  ...(['meetingRoom', 'claimRoom', 'itSystem'] as const).map((slotId) => ({
    ...equipmentSlots[slotId],
    slotId,
  })),
] satisfies (Point & { slotId: EquipmentSlotId })[]

export const decorSlots = {
  artWall: { x: 3, y: 0 },
  sofa: { x: 6, y: 12 },
  plants: { x: 12, y: 6 },
  reception: { x: 10, y: 12 },
  trophies: { x: 0, y: 2 },
  lamp: { x: 7, y: 0 },
} satisfies Record<DecorId, Point>

export function createOfficeGrid(
  expanded: boolean,
  floor: Floor = 1,
  seatIds?: string[],
  items: Point[] = [],
) {
  const count = expanded ? balance.office.expandedSeats : balance.office.seats
  // 每組座位在四個部門各配置一席，二樓採對角排列。
  const offsets = [
    [1, 2],
    [3, floor === 2 ? 4 : 2],
    [1, 4],
    [3, 4],
    [2, 2],
    [2, 4],
    [4, 2],
  ] as const
  const seats = Array.from({ length: seatIds?.length ?? count }, (_, i) => {
    const zone = zones[i % 4]!
    const [dx, dy] = offsets[Math.floor(i / zones.length)]!
    const x = zone.x + dx
    const y = zone.y + dy
    return { x, y, seatId: seatIds?.[i] ?? 'seat-' + (i + 1), interaction: { x, y: y - 1 } }
  })
  const partitions = zones.flatMap((z) =>
    (z.department === 'RI' ? [1] : [1, 2, 3]).map((dx) => ({ x: z.x + dx, y: z.y })),
  )
  const plants = [
    { x: 0, y: 0 },
    { x: 0, y: 12 },
    { x: 12, y: 0 },
    { x: 6, y: 0 },
    { x: 0, y: 7 },
    { x: 12, y: 12 },
    { x: 5, y: 5 },
    { x: 11, y: 5 },
  ]
  const lounge = [
    { x: 0, y: 3 },
    { x: 0, y: 4 },
  ]
  const table = [
    { x: 9, y: 0 },
    { x: 10, y: 0 },
  ]
  const occupied = new Set(items.map(key))
  const free = (p: Point) => !occupied.has(key(p))
  const fixtures = {
    partitions: partitions.filter(free),
    plants: plants.filter(free),
    lounge: lounge.filter(free),
    table: table.filter(free),
  }
  const obstacles = [...seats, ...Object.values(fixtures).flat(), ...items]
  const blocked = new Set(obstacles.map(key))
  const walkable = (p: Point) =>
    Number.isInteger(p.x) &&
    Number.isInteger(p.y) &&
    p.x >= 0 &&
    p.y >= 0 &&
    p.x < size &&
    p.y < size &&
    !blocked.has(key(p))
  return { floor, expanded, seats, ...fixtures, obstacles, walkable }
}
export type OfficeGrid = ReturnType<typeof createOfficeGrid>
