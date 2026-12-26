import type { Floor, DecorId } from '../data/office'
import type { BonusPolicy } from '../data/career'
import { create } from 'zustand'
import { createClock } from '../engine/clock'
import { applyCommand, createInitialState, stepDay } from '../engine/simulation'
import type { GameCommand } from '../engine/commands'
import type {
  Department,
  GameOptions,
  GameState,
  SavePayload,
  Specialty,
  RenewalStrategy,
  RiStance,
} from '../engine/types'
import { createSaveManager } from '../persistence/saveManager'
import { validateSave } from '../persistence/validation'
import { navigate, notify, useUI } from './uiStore'

type Command<T = GameCommand> = T extends GameCommand ? Omit<T, 'commandId'> : never
type Store = {
  game: GameState
  saveId: string
  revision: number
  status: '讀取中' | '尚未存檔' | '儲存中' | '已儲存' | '儲存失敗' | '讀取失敗'
  busy: boolean
}
export const useGame = create<Store>(() => ({
  game: createInitialState(1),
  saveId: 'main',
  revision: 0,
  status: '讀取中',
  busy: false,
}))
const { getState: get, setState: set } = useGame
const clock = createClock()
let manager: ReturnType<typeof createSaveManager>
let started = false
// randomUUID may be unavailable when testing over a local network.
function uniqueId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, '0')).join(
    '',
  )
}
function lost() {
  set({ status: '讀取失敗' })
  notify('存檔連線中斷，請關閉其他遊戲分頁後重新載入。')
}
function loaded(payload: SavePayload) {
  const { revision, gameVersion, schemaVersion, saveId, ...game } = payload
  clock.reset()
  set({ game, revision, status: '已儲存' })
  useUI.setState({ reducedMotion: game.settings.reducedMotion })
}
export async function initialize() {
  if (started) return
  started = true
  try {
    manager = createSaveManager(get().saveId, undefined, { onLost: lost, ownerId: uniqueId() })
    const payload = await manager.loadPayload()
    if (payload) loaded(payload)
    else set({ status: '尚未存檔' })
  } catch {
    set({ status: '讀取失敗' })
  }
}
function blocked() {
  return get().busy || get().status === '讀取失敗' || get().status === '讀取中'
}
export async function save(manual = false) {
  if (blocked() || useUI.getState().welcome) return
  set({ status: '儲存中' })
  try {
    const { revision } = await manager.save(get().game)
    set({ revision, status: '已儲存' })
    if (manual) notify('進度已儲存')
    return true
  } catch {
    if (get().status !== '讀取失敗') set({ status: '儲存失敗' })
    notify('無法儲存進度，請檢查瀏覽器儲存空間。')
    return false
  }
}
export async function download() {
  if (!(await save())) return
  try {
    const url = URL.createObjectURL(new Blob([await manager.exportJson()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = '風險帝國-' + get().revision + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  } catch {
    notify('無法匯出存檔，請稍後再試。')
  }
}
export async function restore(file: File) {
  if (blocked()) return
  set({ busy: true })
  try {
    const json = await file.text()
    validateSave(JSON.parse(json))
    if (!confirm('匯入後將取代目前進度，確定繼續嗎？')) return
    try {
      loaded(await manager.importJson(json))
      enter()
      notify('已匯入存檔')
    } catch {
      notify('無法寫入存檔，請檢查儲存空間。')
    }
  } catch {
    notify('存檔格式錯誤或版本不相容，請選擇有效的遊戲存檔。')
  } finally {
    set({ busy: false })
  }
}
function showDecision(game: GameState, previous?: GameState) {
  const pending = game.events.pending
  const current = useUI.getState().decision
  const next =
    pending.find((e) => e.major) ??
    pending.find((e) => e.eventInstanceId === current) ??
    pending.find((e) => !previous?.events.pending.some((p) => p.eventInstanceId === e.eventInstanceId))
  useUI.setState({ decision: next?.eventInstanceId ?? null })
}
function enter() {
  navigate()
  useUI.setState({ welcome: false, activeFloor: 1, reducedMotion: get().game.settings.reducedMotion })
  showDecision(get().game)
}
function commit(game: GameState) {
  const previous = get().game
  set({ game })
  useUI.setState({ reducedMotion: game.settings.reducedMotion })
  showDecision(game, previous)
  if (
    game.events.pending.some((e) => e.major) ||
    previous.processedCommandIds.length !== game.processedCommandIds.length ||
    previous.ledger.length !== game.ledger.length ||
    previous.events.history.length !== game.events.history.length
  )
    void save()
}
export const brokerage = {
  expandFloor: (floor: Exclude<Floor, 1>) => dispatch({ type: 'EXPAND_FLOOR', floor }),
  assignEmployeeFloor: (employeeId: string, floor: Floor) =>
    dispatch({ type: 'ASSIGN_EMPLOYEE_FLOOR', employeeId, floor }),
  purchaseDecor: (decorId: DecorId, floor: Floor) => dispatch({ type: 'PURCHASE_DECOR', decorId, floor }),
  promoteEmployee: (employeeId: string) => dispatch({ type: 'PROMOTE_EMPLOYEE', employeeId }),
  assignDepartmentHead: (employeeId: string, department: Department) =>
    dispatch({ type: 'ASSIGN_DEPARTMENT_HEAD', employeeId, department }),
  setAnnualBonusPolicy: (policy: BonusPolicy) => dispatch({ type: 'SET_ANNUAL_BONUS_POLICY', policy }),
  assignSpecialty: (employeeId: string, specialty: Specialty) =>
    dispatch({ type: 'assignSpecialty', employeeId, specialty }),
  assignTaskForce: (clientId: string, employeeIds: string[]) =>
    dispatch({ type: 'assignTaskForce', clientId, employeeIds }),
  setRenewalStrategy: (clientId: string, strategy: RenewalStrategy) =>
    dispatch({ type: 'setRenewalStrategy', clientId, strategy }),
  setRiNegotiation: (clientId: string, stance: RiStance) =>
    dispatch({ type: 'setRiNegotiation', clientId, stance }),
}
const errors: Record<string, string> = {
  樓層已滿: '這一層已滿，請選擇其他樓層。',
  'Invalid specialty': '請選擇部門內的專業分支。',
  'Invalid task force': '請選擇至少兩個部門，每個部門限一人，或清空小組。',
  'Invalid renewal': '請確認客戶有有效保單及續保策略。',
  'Invalid stance': '請確認臨分協商方式。',
  'Unavailable client': '找不到客戶或客戶已流失。',
  'Insufficient cash': '現金不足。',
  'Cannot expand': '尚未符合擴建條件。',
  'Reassign workstation first': '請先將工作站轉交其他同仁。',
  'Pending employee decision': '請先處理這位同仁的待決事件。',
  'Candidate or seat unavailable': '人選已更新或座位已滿。',
}
export function dispatch(command: Command) {
  if (blocked()) return false
  try {
    const game = applyCommand(get().game, { ...command, commandId: uniqueId() })
    commit(game)
    return true
  } catch (error) {
    notify(errors[String((error as Error).message)] ?? '目前無法執行，請確認條件後再試。')
    return false
  }
}
export function start(companyName?: string) {
  if (companyName !== undefined) return startNewGame({ companyName })
  if (!blocked()) enter()
}

export function startNewGame({ companyName = '風險帝國', difficulty = 'standard' }: GameOptions = {}) {
  if (blocked()) return
  if (!companyName.trim()) return notify('請輸入公司名稱')
  if (!dispatch({ type: 'startNewGame', seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
    companyName: companyName.trim(), difficulty })) return
  clock.reset()
  enter()
  void save()
}
export function run() {
  void initialize()
  let last = performance.now()
  function tick() {
    const now = performance.now(),
      elapsed = now - last
    last = now
    const ui = useUI.getState(),
      { game } = get()
    if (
      blocked() ||
      ui.welcome ||
      ui.decision ||
      document.hidden ||
      game.company.status === 'bankrupt' ||
      game.events.pending.some((e) => e.major)
    )
      return
    clock.advance(elapsed, game.speed, () => {
      const next = stepDay(get().game)
      commit(next)
      return !!next.speed && !useUI.getState().decision && next.company.status !== 'bankrupt'
    })
  }
  const loop = setInterval(tick, 100)
  const autosave = setInterval(() => void save(), 30000)
  function visibility() {
    last = performance.now()
    if (document.hidden && !useUI.getState().welcome) {
      if (get().game.speed) dispatch({ type: 'setSpeed', speed: 0 })
      else void save()
    }
  }
  function close() {
    void manager?.close()
  }
  function resume(event: PageTransitionEvent) {
    if (event.persisted) location.reload()
  }
  window.addEventListener('pageshow', resume)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', close)
  return () => {
    clearInterval(loop)
    clearInterval(autosave)
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', close)
    window.removeEventListener('pageshow', resume)
  }
}
