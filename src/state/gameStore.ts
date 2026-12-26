import { tr, locale, loadLocale, useLocale } from '../i18n'
import { errors, messages } from '../i18n/zh-TW'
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
  status: 'loading' | 'unsaved' | 'saving' | 'saved' | 'saveFailed' | 'loadFailed'
  busy: boolean
}
export const useGame = create<Store>(() => ({
  game: createInitialState(1),
  saveId: 'main',
  revision: 0,
  status: 'loading',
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
  set({ status: 'loadFailed' })
  notify(() => tr(messages.connectionLost))
}
function loaded(payload: SavePayload) {
  const { revision, gameVersion, schemaVersion, saveId, ...game } = payload
  clock.reset()
  loadLocale(game.settings.locale)
  game.settings.locale = locale()
  set({ game, revision, status: 'saved' })
  useUI.setState({ reducedMotion: game.settings.reducedMotion })
}
export async function initialize() {
  if (started) return
  started = true
  try {
    manager = createSaveManager(get().saveId, undefined, { onLost: lost, ownerId: uniqueId() })
    const payload = await manager.loadPayload()
    if (payload) loaded(payload)
    else {
      loadLocale()
      set({ status: 'unsaved' })
    }
  } catch {
    set({ status: 'loadFailed' })
  }
}
function blocked() {
  return get().busy || get().status === 'loadFailed' || get().status === 'loading'
}
export async function save(manual = false) {
  if (blocked() || useUI.getState().welcome) return
  set({ status: 'saving' })
  try {
    const { revision } = await manager.save(get().game)
    set({ revision, status: 'saved' })
    if (manual) notify(() => tr(messages.saved))
    return true
  } catch {
    if (get().status !== 'loadFailed') set({ status: 'saveFailed' })
    notify(() => tr(messages.saveFailed))
    return false
  }
}
export async function download() {
  if (!(await save())) return
  try {
    const url = URL.createObjectURL(new Blob([await manager.exportJson()], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = tr(messages.filePrefix) + get().revision + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  } catch {
    notify(() => tr(messages.exportFailed))
  }
}
export async function restore(file: File) {
  if (blocked()) return
  set({ busy: true })
  try {
    const json = await file.text()
    validateSave(JSON.parse(json))
    if (!confirm(tr(messages.replaceSave))) return
    try {
      loaded(await manager.importJson(json))
      enter()
      notify(() => tr(messages.imported))
    } catch {
      notify(() => tr(messages.writeFailed))
    }
  } catch {
    notify(() => tr(messages.invalidSave))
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
function hasSeenTour() {
  try {
    return localStorage.getItem('tourSeen') === '1'
  } catch {
    return false
  }
}
export function finishTour() {
  try {
    localStorage.setItem('tourSeen', '1')
  } catch {
    /* Session only */
  }
  useUI.setState({ tour: null })
}
useLocale.subscribe(({ locale }) => {
  const game = get().game
  set({ game: { ...game, settings: { ...game.settings, locale } } })
  if (!useUI.getState().welcome) void save()
})
function enter() {
  useUI.setState({ tour: null })
  navigate()
  useUI.setState({ welcome: false, activeFloor: 1, reducedMotion: get().game.settings.reducedMotion })
  showDecision(get().game)
}
function commit(game: GameState) {
  const previous = get().game
  game.settings.locale = locale()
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
export function dispatch(command: Command) {
  if (blocked()) return false
  try {
    const game = applyCommand(get().game, { ...command, commandId: uniqueId() })
    commit(game)
    return true
  } catch (error) {
    notify(() => tr(errors[String((error as Error).message)] ?? '') || tr(messages.commandFailed))
    return false
  }
}
export function start(companyName?: string) {
  if (companyName !== undefined) return startNewGame({ companyName })
  if (!blocked()) enter()
}

export function startNewGame({
  companyName = tr(messages.defaultCompany),
  difficulty = 'standard',
}: GameOptions = {}) {
  if (blocked()) return
  if (!companyName.trim()) return notify(() => tr(messages.enterName))
  if (
    !dispatch({
      type: 'startNewGame',
      seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
      companyName: companyName.trim(),
      difficulty,
    })
  )
    return
  clock.reset()
  enter()
  if (!hasSeenTour()) useUI.setState({ tour: 0 })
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
      ui.tour !== null ||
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
