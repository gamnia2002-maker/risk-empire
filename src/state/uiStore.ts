import type { Floor } from '../data/office'
import { create } from 'zustand'
import type { Department } from '../engine/types'

export type Panel = 'office' | 'staff' | 'clients' | 'departments' | 'events' | 'finance' | 'settings'
type UI = {
  activeFloor: Floor
  officeTab: 'equipment' | 'decor' | 'expand'
  panel: Panel
  selectedEmployeeId: string | null
  selectedDepartment: Department | null
  propId: string | null
  equipment: boolean
  newCompany: boolean
  welcome: boolean
  reducedMotion: boolean
  decision: string | null
  toast: string
}
export const useUI = create<UI>(() => ({
  activeFloor: 1,
  officeTab: 'equipment',
  panel: 'office',
  selectedEmployeeId: null,
  selectedDepartment: null,
  propId: null,
  equipment: false,
  newCompany: false,
  welcome: true,
  reducedMotion: false,
  decision: null,
  toast: '',
}))
export function navigate(
  panel: Panel = 'office',
  selectedEmployeeId: string | null = null,
  selectedDepartment: Department | null = null,
  equipment = false,
  officeTab: UI['officeTab'] = 'equipment',
) {
  useUI.setState({ panel, officeTab, propId: null, selectedEmployeeId, selectedDepartment, equipment })
}
let timer: ReturnType<typeof setTimeout>
export function notify(toast: string) {
  clearTimeout(timer)
  useUI.setState({ toast })
  timer = setTimeout(() => useUI.setState({ toast: '' }), 4000)
}
