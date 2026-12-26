import { tr, useLocale } from '../i18n'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { Department, GameState } from '../engine/types'
import type { Daylight } from './daylight'
import type { OfficeScene } from './OfficeScene'
import { floors, type Floor } from '../data/office'

export interface OfficeProps {
  activeFloor?: Floor
  state: Readonly<GameState>
  mode?: Daylight
  selectEquipment?: (id: string | null) => void
  selectedEmployeeId?: string | null
  selectedDepartment?: Department | null
  selectEmployee?: (id: string) => void
  selectDepartment?: (department: Department) => void
  ref?: Ref<Pick<OfficeScene, 'syncState' | 'snapshot' | 'recenter'>>
}

export function OfficeCanvas({
  state,
  activeFloor = 1,
  ref,
  mode,
  selectEquipment,
  selectedEmployeeId = null,
  selectedDepartment = null,
  selectEmployee,
  selectDepartment,
}: OfficeProps) {
  const { locale } = useLocale()
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<OfficeScene | null>(null)
  const latest = useRef({
    activeFloor,
    state,
    mode,
    selectEquipment,
    selectedEmployeeId,
    selectedDepartment,
    selectEmployee,
    selectDepartment,
  })
  const [failed, setFailed] = useState(false)
  useImperativeHandle(
    ref,
    () => ({
      syncState(s, light = latest.current.mode) {
        latest.current.state = s
        scene.current?.syncState(s, light, latest.current.activeFloor)
      },
      recenter: () => scene.current?.recenter(),
      snapshot: () => scene.current?.snapshot() ?? [],
    }),
    [],
  )
  useEffect(() => {
    Object.assign(latest.current, { selectedEmployeeId, selectedDepartment })
    scene.current?.select(selectedEmployeeId, selectedDepartment)
    latest.current.selectEquipment = selectEquipment
    latest.current.selectEmployee = selectEmployee
    latest.current.selectDepartment = selectDepartment
  }, [selectEquipment, selectEmployee, selectDepartment, selectedEmployeeId, selectedDepartment])
  useEffect(() => {
    latest.current.state = state
    latest.current.mode = mode
    latest.current.activeFloor = activeFloor
    scene.current?.syncState(state, mode, activeFloor)
  }, [state, mode, activeFloor, locale])
  useEffect(() => {
    let disposed = false
    async function mount() {
      const { OfficeScene } = await import('./OfficeScene')
      if (disposed) return
      const view = new OfficeScene(
        (id) => latest.current.selectEmployee?.(id),
        (department) => latest.current.selectDepartment?.(department),
        (id) => latest.current.selectEquipment?.(id),
      )
      await view.init()
      if (disposed) return view.destroy()
      scene.current = view
      view.select(latest.current.selectedEmployeeId, latest.current.selectedDepartment)
      view.attach(host.current!, latest.current.state, latest.current.mode, latest.current.activeFloor)
    }
    void mount().catch((error) => {
      if (!disposed) {
        console.error(error)
        setFailed(true)
      }
    })
    return () => {
      disposed = true
      scene.current?.destroy()
      scene.current = null
    }
  }, [])
  return (
    <div
      ref={host}
      aria-label={activeFloor + 'F ' + tr(floors[activeFloor].name)}
      style={{ width: '100%', height: '100%', overflow: 'hidden', background: 'transparent' }}
    >
      {failed && (
        <span role="alert" style={{ color: 'ivory' }}>
          {tr('無法顯示辦公室，請重新載入頁面。')}
        </span>
      )}
    </div>
  )
}
export default OfficeCanvas
