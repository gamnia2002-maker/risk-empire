import type { SavePayload } from '../engine/types'

export interface Lease { webLock?: boolean; ownerId: string; epoch: number; expiresAt: number }
export interface Slot {
  current?: SavePayload
  backups: SavePayload[]
  lease?: Lease
}
export interface Database {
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

export function openDatabase(factory = globalThis.indexedDB): Database {
  if (!factory) return memoryDatabase()
  const ready = new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open('risk-empire', 1)
    request.onupgradeneeded = () => {
      const db = request.result
      db.createObjectStore('saves', { keyPath: 'saveId' })
      db.createObjectStore('backups', { keyPath: ['saveId', 'revision'] })
      db.createObjectStore('leases', { keyPath: 'saveId' })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
  })
  return {
    async transact<T>(id: string, change: (slot: Slot) => T) {
      const db = await ready
      return new Promise<T>((resolve, reject) => {
        const tx = db.transaction(['saves','backups','leases'], 'readwrite')
        const saves = tx.objectStore('saves')
        const backups = tx.objectStore('backups')
        const leases = tx.objectStore('leases')
        const current = saves.get(id)
        const history = backups.getAll(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]))
        const lease = leases.get(id)
        let result: T
        let failure: unknown
        tx.oncomplete = () => resolve(result)
        tx.onabort = () => reject(failure ?? tx.error ?? new Error('Save aborted'))
        lease.onsuccess = () => {
          try {
            const slot: Slot = { current: current.result, backups: history.result, lease: lease.result }
            result = change(slot)
            if (slot.current !== current.result && slot.current) saves.put(slot.current)
            if (slot.backups !== history.result) {
              for (const old of history.result) if (!slot.backups.includes(old)) backups.delete([id, old.revision])
              for (const old of slot.backups) if (!history.result.includes(old)) backups.put(old)
            }
            if (slot.lease !== lease.result && slot.lease) leases.put({ ...slot.lease, saveId: id })
          } catch (error) {
            failure = error
            tx.abort()
          }
        }
      })
    },
  }
}
