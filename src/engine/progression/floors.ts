import { syncDefaultPlacedItems } from '../office/placement'
import { floors, decor, type Floor, type DecorId } from '../../data/office'
import { check, post } from '../economy/ledger'
import type { GameState } from '../types'

export function floorSeats(floor: Floor) {
  const start = floor === 1 ? 0 : floors[(floor - 1) as Floor].cap
  return Array.from({ length: floors[floor].cap - start }, (_, i) => 'seat-' + (start + i + 1))
}

function openFloor(office: GameState['office'], floor: 2 | 3 | 4) {
  office.unlockedFloors.push(floor)
  office.headcountCap = floors[floor].cap
  office.expanded = true
  const hq = office.floors[0]
  office.floors.push({ id: floor, status: 'active', seatIds: floorSeats(floor),
    departments: [...hq.departments], slotIds: [] })
  // 舊版設備格位沿用總部編號。
  if (floor === 2) for (let i = floors[1].cap + 1; i <= floors[2].cap; i++) hq.slotIds.push(`desk-${i}`)
}

function buy(s: GameState, kind: 'floorExpansion' | 'decor', key: string, amount: number) {
  check(s.company.cash >= amount, '現金不足')
  check(post(s, { kind, transactionKey: key, sourceId: key, amount, day: s.gameDay }), '已購買')
}

export function expandFloor(s: GameState, floor: 2 | 3 | 4) {
  check(floor === s.office.unlockedFloors.length + 1 && floors[floor], '請依序擴建樓層')
  buy(s, 'floorExpansion', 'floor_expand_' + floor, floors[floor].cost)
  openFloor(s.office, floor)
}

export function purchaseDecor(s: GameState, decorId: DecorId, floor: Floor) {
  check(Object.hasOwn(decor, decorId) && s.office.unlockedFloors.includes(floor), '家具或樓層無效')
  buy(s, 'decor', `decor_${decorId}_f${floor}`, decor[decorId].cost)
  s.office.decor.push({ decorId, floor })
  syncDefaultPlacedItems(s)
}

export function freeSeat(s: GameState, floor?: number) {
  for (const f of s.office.floors) {
    if (f.status !== 'active' || floor !== undefined && floor !== f.id) continue
    const seatId = f.seatIds.find(id => !s.employees.some(e => e.seatId === id))
    if (seatId) return { seatId, floorId: f.id }
  }
}

export function assignFloor(s: GameState, id: string, floor: Floor) {
  const e = s.employees.find(x => x.id === id)
  check(e && s.office.unlockedFloors.includes(floor), '員工或樓層無效')
  if (e.floorId === floor) return
  const seat = freeSeat(s, floor)
  check(seat, '樓層已滿')
  Object.assign(e, seat)
}
