import { saveErrorKind } from './errors'
import type { GameState, SavePayload } from '../engine/types'
import { SCHEMA_VERSION } from '../engine/types'
import { check } from '../engine/economy/ledger'
import { openDatabase, type Database, type Slot } from './database'
import { validateSave } from './validation'

function valid(x: unknown): SavePayload[] {
  try { return [validateSave(x)] } catch { return [] }
}

function snapshot({ schemaVersion, gameVersion, saveId, revision, ...state }: SavePayload): GameState {
  return state
}

function preserveLegacy(slot: Slot, raw: { schemaVersion: number }) {
  if (raw.schemaVersion === 6) slot.v6Backup ??= raw
  else slot.v5Backup ??= raw
}

function upgradeCurrent(slot: Slot, id: string) {
  const raw = slot.current
  if (!raw || raw.schemaVersion === SCHEMA_VERSION) return
  try {
    const migrated = validateSave(raw)
    check(migrated.saveId === id, 'Wrong save ID')
    preserveLegacy(slot, raw)
    slot.current = migrated
  } catch (cause) {
    throw new Error('Save migration failed. Original save preserved.', { cause })
  }
}

function latest(slot: Slot, id: string, recovering = false) {
  upgradeCurrent(slot, id)
  const saves = [slot.current, ...slot.backups].flatMap(valid).filter(p => p.saveId === id)
    .sort((a,b) => b.revision - a.revision)
  check(recovering || saves.length || (!slot.current && !slot.backups.length), 'No valid save or backup')
  return saves
}

interface Options {
  now?: () => number
  ownerId?: string
  locks?: LockManager | null
  onLost?: (error: unknown) => void
}
const ttl = 15000
const busy = 'Game already open or writer lease lost'

export function createSaveManager(saveId: string, db: Database = openDatabase(), options: Options = {}) {
  const now = options.now ?? Date.now
  const ownerId = options.ownerId ?? crypto.randomUUID()
  const locks = options.locks === undefined ? globalThis.navigator?.locks : options.locks
  let epoch: number | undefined
  let expected = 0
  let release: (() => void) | undefined
  let heartbeat: ReturnType<typeof setInterval> | undefined
  let lost = false
  let tail = Promise.resolve()
  function serialize<T>(fn: () => Promise<T>) {
    const result = tail.then(fn)
    tail = result.then(() => {}, () => {})
    return result
  }

  function verify(slot: Slot) {
    const l = slot.lease
    if (lost || !l || l.ownerId !== ownerId || l.epoch !== epoch) {
      const error = new Error(busy)
      stop(error)
      throw error
    }
    // A suspended fallback writer may renew only if neither epoch nor owner changed.
    if (!locks && l.expiresAt <= now()) slot.lease = { ...l, expiresAt: now() + ttl }
    check((slot.current?.revision ?? 0) === expected, 'Stale revision')
  }

  function stop(error: unknown) {
    if (lost) return
    lost = true
    clearInterval(heartbeat)
    release?.()
    options.onLost?.(error)
  }

  async function acquire() {
    check(!lost, busy)
    if (epoch !== undefined) return
    if (locks) {
      await new Promise<void>((resolve, reject) => {
        locks.request('risk-empire:' + saveId, { ifAvailable: true }, lock => {
          check(lock, busy)
          return new Promise<void>(unlock => { release = unlock; resolve() })
        }).catch(reject)
      })
    }
    try {
      const acquired = await db.transact(saveId, slot => {
        // A reload can release its exclusive Web Lock before pagehide finishes
        // clearing IndexedDB. Only supersede a lease backed by that same lock.
        check(!slot.lease || slot.lease.expiresAt <= now() || (locks && slot.lease.webLock), busy)
        const epoch = (slot.lease?.epoch ?? 0) + 1
        slot.lease = { ownerId, epoch, webLock: !!locks, expiresAt: now() + ttl }
        return { epoch, revision: slot.current?.revision ?? 0 }
      })
      expected = acquired.revision
      epoch = acquired.epoch
      // A Web Lock already holds exclusive ownership, even while the tab sleeps.
      if (locks) return
      heartbeat = setInterval(() => {
        void serialize(async () => {
          if (epoch === undefined || lost) return
          await db.transact(saveId, slot => {
            verify(slot)
            slot.lease = { ownerId, epoch: epoch!, webLock: !!locks, expiresAt: now() + ttl }
          }).catch(error => { if (saveErrorKind(error) === 'lock') stop(error) })
        })
      }, ttl / 3)
      if (typeof heartbeat === 'object') heartbeat.unref()
    } catch (error) {
      release?.()
      throw error
    }
  }

  function read() {
    return serialize(async () => {
      await acquire()
      return db.transact(saveId, slot => {
        verify(slot)
        return latest(slot, saveId)[0]
      })
    })
  }

  async function write(state: GameState, legacy?: { schemaVersion: number }) {
    const data = validateSave({ ...structuredClone(state), schemaVersion: SCHEMA_VERSION,
      gameVersion: '1.2A', saveId, revision: 0 })
    return serialize(async () => {
      await acquire()
      const result = await db.transact(saveId, slot => {
        verify(slot)
        const revision = expected + 1
        check(Number.isSafeInteger(revision), 'Revision overflow')
        slot.backups = latest(slot, saveId, true).slice(0,3)
        if (legacy !== undefined) preserveLegacy(slot, legacy)
        slot.current = { ...data, revision }
        return slot.current
      })
      expected = result.revision
      return result
    })
  }

  return {
    save: (state: GameState) => write(state),
    loadPayload: read,
    reconnect() {
      return serialize(async () => {
        await db.reconnect?.()
        if (locks || lost || epoch === undefined) return
        await db.transact(saveId, verify)
      })
    },
    async load() {
      const payload = await read()
      return payload ? snapshot(payload) : null
    },
    async exportJson() {
      const payload = await read()
      check(payload, 'No save')
      return JSON.stringify(payload)
    },
    async importJson(json: string) {
      const raw = JSON.parse(json)
      const data = validateSave(raw)
      return write(snapshot(data), raw.schemaVersion === SCHEMA_VERSION ? undefined : raw)
    },
    close() {
      return serialize(async () => {
        clearInterval(heartbeat)
        try {
          if (epoch !== undefined) await db.transact(saveId, slot => {
            if (slot.lease?.ownerId === ownerId && slot.lease.epoch === epoch)
              slot.lease = { ...slot.lease, expiresAt: 0 }
          })
        } finally {
          epoch = undefined
          release?.()
          release = undefined
        }
      })
    },
  }
}

// Attach after loading a slot. Call committed after each successful command or day.
export function attachAutosave(manager: ReturnType<typeof createSaveManager>, get: () => GameState,
  pause: () => void, onError: (error: unknown) => void) {
  let previous = get()
  let saved = previous
  const save = () => {
    const state = get()
    if (state !== saved) void manager.save(state).then(() => { saved = state }, onError)
  }
  const timer = setInterval(save, 30000)
  function visibility() {
    if (document.hidden) {
      pause()
      save()
    }
  }
  document.addEventListener('visibilitychange', visibility)
  return {
    committed() {
      const state = get()
      if (state.ledger.length !== previous.ledger.length ||
        state.events.history.length !== previous.events.history.length) save()
      previous = state
    },
    dispose() {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', visibility)
    },
  }
}
