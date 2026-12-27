import { saveErrorKind } from './errors'
import type { SavePayload } from '../engine/types'

export interface Lease {
  webLock?: boolean
  ownerId: string
  epoch: number
  expiresAt: number
}
export interface Slot {
  v5Backup?: unknown
  v6Backup?: unknown
  current?: SavePayload
  backups: SavePayload[]
  lease?: Lease
}
export interface Database {
  reconnect?(): Promise<void>
  // The synchronous callback runs inside a single readwrite transaction.
  transact<T>(id: string, change: (slot: Slot) => T): Promise<T>
}

export function memoryDatabase(): Database {
  const slots = new Map<string, Slot>()
  return {
    async transact(id, change) {
      const slot = structuredClone(slots.get(id) ?? { backups: [] })
      const result = change(slot)
      slots.set(id, structuredClone(slot))
      return result
    },
  }
}

export function openDatabase(factory?: IDBFactory): Database {
  let cached: Promise<IDBDatabase> | undefined
  function connect() {
    if (cached) return cached
    const ready = new Promise<IDBDatabase>((resolve, reject) => {
      const source = factory ?? globalThis.indexedDB
      if (!source) throw new DOMException('IndexedDB unavailable', 'NotSupportedError')
      const request = source.open('risk-empire', 2)
      request.onupgradeneeded = () => {
        const db = request.result
        db.createObjectStore('legacyBackups')
        if (db.objectStoreNames.contains('saves')) return
        db.createObjectStore('saves', { keyPath: 'saveId' })
        db.createObjectStore('backups', { keyPath: ['saveId', 'revision'] })
        db.createObjectStore('leases', { keyPath: 'saveId' })
      }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        db.onclose = () => {
          if (cached === ready) cached = undefined
        }
        db.onversionchange = () => {
          if (cached === ready) cached = undefined
          db.close()
        }
        resolve(request.result)
      }
    })
    cached = ready
    void ready.catch(() => {
      if (cached === ready) cached = undefined
    })
    return ready
  }

  function execute<T>(db: IDBDatabase, id: string, change: (slot: Slot) => T) {
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['saves', 'backups', 'leases', 'legacyBackups'], 'readwrite')
      const saves = tx.objectStore('saves')
      const backups = tx.objectStore('backups')
      const leases = tx.objectStore('leases')
      const current = saves.get(id)
      const history = backups.getAll(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]))
      const legacy = tx.objectStore('legacyBackups')
      const raw = legacy.get(id)
      const v6 = legacy.get([id, 6])
      const lease = leases.get(id)
      let result: T
      let failure: unknown
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(failure ?? tx.error ?? new DOMException('Save aborted', 'AbortError'))
      lease.onsuccess = () => {
        try {
          const slot: Slot = { v5Backup: raw.result, v6Backup: v6.result, current: current.result, backups: history.result, lease: lease.result }
          result = change(slot)
          if (slot.v5Backup !== raw.result) legacy.put(slot.v5Backup, id)
          if (slot.v6Backup !== v6.result) legacy.put(slot.v6Backup, [id, 6])
          if (slot.current !== current.result && slot.current) saves.put(slot.current)
          if (slot.backups !== history.result) {
            for (const old of history.result)
              if (!slot.backups.includes(old)) backups.delete([id, old.revision])
            for (const old of slot.backups) if (!history.result.includes(old)) backups.put(old)
          }
          if (slot.lease !== lease.result && slot.lease) leases.put({ ...slot.lease, saveId: id })
        } catch (error) {
          failure = error
          tx.abort()
        }
      }
    })
  }
  return {
    async reconnect() {
      await connect()
    },
    async transact<T>(id: string, change: (slot: Slot) => T) {
      for (let attempt = 0; ; attempt++) {
        const connection = connect()
        try {
          return await execute(await connection, id, change)
        } catch (error) {
          if (saveErrorKind(error) !== 'connection') throw error
          if (cached === connection) {
            cached = undefined
            void connection.then(
              (db) => db.close(),
              () => {},
            )
          }
          if (attempt) throw error
        }
      }
    },
  }
}
