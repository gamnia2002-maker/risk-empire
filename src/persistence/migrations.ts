import { employees } from '../data/employees'
import { training } from '../engine/brokerage'
import { createInitialState } from '../engine/simulation'
import { SCHEMA_VERSION, type GameState } from '../engine/types'

export function migrate(input: unknown): unknown {
  if (!input || typeof input !== 'object' || !('schemaVersion' in input)) throw new Error('Missing schema')
  if (input.schemaVersion === SCHEMA_VERSION) return input
  if (input.schemaVersion === 0 && Object.keys(input).length === 4 &&
    'saveId' in input && 'revision' in input && 'gameVersion' in input)
    return { ...createInitialState(1), ...input, schemaVersion: SCHEMA_VERSION }
  if (input.schemaVersion !== 1) throw new Error('Unsupported save schema')
  // Only supply missing fields. The complete migrated snapshot still goes through schema and ledger checks.
  const old = input as unknown as GameState
  return { ...input, schemaVersion: SCHEMA_VERSION,
    employees: old.employees.map(e => {
      const original = employees.find(x => x.id === e.id && x.department === e.department)
      const defaults = original ? { specialty: original.specialty, specialtyProficiency: original.specialtyProficiency }
        : training(e.attributes, e.department)
      return { ...defaults, ...e }
    }),
    candidates: old.candidates.map(c => ({ ...training(c.attributes), ...c })),
    clients: old.clients.map(c => Object.assign({ taskForce: [], renewalStrategy: null, riNegotiation: null }, c)),
  }
}
