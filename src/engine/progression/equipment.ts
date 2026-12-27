import { syncDefaultPlacedItems } from '../office/placement'
import { balance as b } from '../../data/balance'
import { check, purchase } from '../economy/ledger'
import type { GameState, Installation } from '../types'

function available(s: GameState, employeeId: string, except?: string) {
  return s.employees.some(e => e.id === employeeId) &&
    !s.equipment.some(item => item.id !== except && 'employeeId' in item && item.employeeId === employeeId)
}

export function buyEquipment(s: GameState, floorId: number, i: Installation, id: string) {
  const floor = s.office.floors[0]
  check(floorId === floor.id && floor.slotIds.includes(i.slotId) &&
    !s.equipment.some(item => item.slotId === i.slotId), 'Unavailable slot')
  check(Object.hasOwn(b.equipment, i.type) &&
    ('employeeId' in i) === (i.type === 'ergonomic' || i.type === 'dualMonitor'), 'Invalid equipment')
  if ('employeeId' in i) check(i.slotId.startsWith('desk-') && available(s, i.employeeId), 'Invalid workstation')
  else check(i.type === 'coffeeBar' ? i.slotId.startsWith('coffee-') : i.type === i.slotId, 'Invalid installation')
  purchase(s, id, 'equipment', b.equipment[i.type].cost)
  s.equipment.push({ ...i, id, floorId, purchasedDay: s.gameDay })
  syncDefaultPlacedItems(s)
}

export function assignWorkstation(s: GameState, id: string, employeeId: string) {
  const item = s.equipment.find(i => i.id === id)
  check(item && 'employeeId' in item && available(s, employeeId, id), 'Invalid workstation')
  item.employeeId = employeeId
}
