import type { Floor } from '../data/office'
import { create } from 'zustand'
import type { Department, Rotation } from '../engine/types'

export type Panel =
  'office' | 'staff' | 'clients' | 'departments' | 'events' | 'executive' | 'finance' | 'settings'
export type LayoutDraft = { itemId?: string; rotation?: Rotation; tile?: { x: number; y: number } }
type UI = {
  departmentFocus: Department | null
  layoutDraft: LayoutDraft | null
  locate: { id: string } | null
  activeFloor: Floor
  officeTab: 'equipment' | 'decor' | 'expand'
  panel: Panel
  selectedClientId: string | null
  selectedEmployeeId: string | null
  selectedDepartment: Department | null
  propId: string | null
  equipment: boolean
  newCompany: boolean
  welcome: boolean
  reducedMotion: boolean
  decision: string | null
  tour: number | null
  toast: (() => string) | null
}
export const useUI = create<UI>(() => ({
  departmentFocus: null,
  layoutDraft: null,
  locate: null,
  activeFloor: 1,
  officeTab: 'equipment',
  panel: 'office',
  selectedClientId: null,
  selectedEmployeeId: null,
  selectedDepartment: null,
  propId: null,
  equipment: false,
  newCompany: false,
  welcome: true,
  reducedMotion: false,
  decision: null,
  tour: null,
  toast: null,
}))
export function navigate(
  panel: Panel = 'office',
  selectedEmployeeId: string | null = null,
  selectedDepartment: Department | null = null,
  equipment = false,
  officeTab: UI['officeTab'] = 'equipment',
) {
  useUI.setState({ panel, selectedClientId: null, officeTab, propId: null, selectedEmployeeId, selectedDepartment, equipment })
}
let timer: ReturnType<typeof setTimeout>
export function notify(toast: () => string) {
  clearTimeout(timer)
  useUI.setState({ toast })
  timer = setTimeout(() => useUI.setState({ toast: null }), 4000)
}
