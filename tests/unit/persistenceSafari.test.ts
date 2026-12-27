import { afterEach, expect, test, vi } from 'vitest'
import { IDBDatabase, IDBFactory, IDBKeyRange, forceCloseDatabase } from 'fake-indexeddb'
import { openDatabase } from '../../src/persistence/database'
import { saveErrorKind } from '../../src/persistence/errors'
import { dispatch, run, save, useGame } from '../../src/state/gameStore'
import { useUI } from '../../src/state/uiStore'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('unexpected close and version changes invalidate the cache, closing transactions retry once', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const factory = new IDBFactory()
  const open = vi.spyOn(factory, 'open')
  const db = openDatabase(factory)
  const read = () => db.transact('test', (s) => s.backups.length)
  await read()
  forceCloseDatabase(open.mock.results[0]!.value.result)
  await new Promise((resolve) => setImmediate(resolve))
  await read()
  expect(open).toHaveBeenCalledTimes(2)
  open.mock.results[1]!.value.result.onversionchange()
  await read()
  expect(open).toHaveBeenCalledTimes(3)
  const fail = () => {
    throw new DOMException('closing', 'InvalidStateError')
  }
  const tx = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(fail)
  await expect(read()).resolves.toBe(0)
  expect(tx).toHaveBeenCalledTimes(2)
  tx.mockImplementation(fail)
  await expect(read()).rejects.toMatchObject({ name: 'InvalidStateError' })
  expect(tx).toHaveBeenCalledTimes(4)
})

test('only genuine quota failures report insufficient space', () => {
  for (const [name, kind] of Object.entries({
    QuotaExceededError: 'quota',
    InvalidStateError: 'connection',
    AbortError: 'connection',
    SecurityError: 'unavailable',
    NotAllowedError: 'unavailable',
    Error: 'unknown',
  }))
    expect(saveErrorKind(new DOMException('', name))).toBe(kind)
  expect(saveErrorKind(new Error('writer lease lost'))).toBe('lock')
})

test('idle intervals skip saves, dirty days persist, failures notify once until recovery', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'performance'] })
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', Object.assign(new EventTarget(), { documentElement: {}, hidden: false }))
  vi.stubGlobal('location', new URL('http://localhost'))
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const stop = run()
  const state = useGame.getState
  const settled = async () => {
    for (let n = 0; n < 100 && ['loading', 'saving'].includes(state().status); n++)
      await new Promise((resolve) => setImmediate(resolve))
  }
  await settled()
  useUI.setState({ welcome: false })
  dispatch({ type: 'setSpeed', speed: 0 })
  await settled()
  const revision = state().revision
  expect(revision).toBeGreaterThan(0)
  expect(state().dirty).toBe(false)
  await vi.advanceTimersByTimeAsync(30000)
  await settled()
  expect(state().revision).toBe(revision)
  useGame.setState({ game: { ...state().game, speed: 1 } })
  await vi.advanceTimersByTimeAsync(30000)
  await settled()
  expect(state().revision).toBeGreaterThan(revision)
  const tx = vi.spyOn(IDBDatabase.prototype, 'transaction')
  tx.mockImplementation(() => {
    throw new DOMException('', 'QuotaExceededError')
  })
  dispatch({ type: 'setSpeed', speed: 0 })
  await settled()
  expect(state().dirty).toBe(true)
  const first = useUI.getState().toast
  expect(first?.()).toContain('儲存空間不足')
  await vi.advanceTimersByTimeAsync(30000)
  await settled()
  expect(useUI.getState().toast).toBeNull()
  tx.mockImplementation(() => {
    throw new DOMException('', 'SecurityError')
  })
  await save()
  expect(useUI.getState().toast?.()).toContain('私密瀏覽')
  tx.mockRestore()
  await save()
  expect(state()).toMatchObject({ dirty: false, lastSaveErrorKind: null })
  stop()
})
