import { SCHEMA_VERSION } from '../engine/types'

export function migrate(input: unknown): unknown {
  if (typeof input !== 'object' || !input || !('schemaVersion' in input) || input.schemaVersion !== SCHEMA_VERSION)
    throw new Error('Unsupported save schema')
  return input
}
