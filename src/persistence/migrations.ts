import { syncDefaultPlacedItems } from '../engine/office/placement'
import { clamp } from '../engine/employees/attributes'
import { employeeName } from '../engine/employees/names'
import { syncCrisis } from '../engine/economy/survival'
import type { Candidate, Employee } from '../engine/types'
import { clientDefaults, reservedNames } from '../engine/clients/nameGenerator'
import { attendanceDefaults } from '../engine/employees/attendance'
import { floors } from '../data/office'
import { employees } from '../data/employees'
import { training } from '../engine/brokerage'
import { createInitialState } from '../engine/simulation'
import { SCHEMA_VERSION, type GameState } from '../engine/types'

export { SAVE_SCHEMA_VERSION } from '../engine/types'

function upgradeV3(input: object) {
  const old = input as GameState
  return { achievements: [], annualReviews: [], reviewLedgerStart: 0, taskForceWins: 0, zeroBacklogStreakDays: 0,
    ...input, company: { ...old.company, difficulty: old.company.difficulty ?? 'standard' } }
}

// Public migrations must pass the same schema, references and ledger checks as a load.
export { validateSave as migrate } from './validation'

export function upgradeSchema(input: unknown): unknown {
  if (!input || typeof input !== 'object' || !('schemaVersion' in input)) throw new Error('Missing schema')
  if (input.schemaVersion === SCHEMA_VERSION) return input
  const old = input.schemaVersion === 6 ? input as GameState & { schemaVersion: 6 } : upgradeToV6(input)
  const staff = (e: Employee): Employee => ({ ...e, careerMilestones: e.careerMilestones === undefined
    ? [{ day: e.hiredDay, kind: 'hired' }] : e.careerMilestones })
  const result = { ...old, schemaVersion: SCHEMA_VERSION, employees: old.employees.map(staff),
    resignedEmployees: old.resignedEmployees.map(staff), office: { ...old.office, placedItems: old.office.placedItems === undefined ? [] : [...old.office.placedItems] } }
  syncDefaultPlacedItems(result)
  return result
}

function upgradeToV6(input: object & { schemaVersion: unknown }) {
  const old = upgradeLegacy(input) as GameState & { saveId: string }
  const people = [...old.employees, ...(old.resignedEmployees ?? []), ...old.candidates]
  const names = new Set(people.map(e => e.name).filter(name => !/\p{Script=Han}/u.test(name)))
  const mapped = new Map<string, string>()
  for (const e of people.sort((a,b) => a.id < b.id ? -1 : 1)) if (/\p{Script=Han}/u.test(e.name))
    mapped.set(e.id, employeeName(e.id, old.initialSeed, names))
  const person = (e: Candidate) => ({ ...e, name: mapped.get(e.id) ?? e.name,
    attributes: migrateAttributes(e.attributes), traits: e.traits ?? (e.trait ? [e.trait] : []) })
  const staff = (e: Employee) => ({ ...attendanceDefaults, ...e, ...person(e),
    baseSalary: e.baseSalary ?? e.salary, owedArrears: 0, arrearsSinceDay: null, arrearsDays: 0, enduredArrears: false })
  const employees = old.employees.map(staff)
  const used = reservedNames(old.clients.filter(c => c.nameGenerationVersion))
  const clients = old.clients.map(c => {
    if (c.nameGenerationVersion) return c
    const fields = clientDefaults({ ...old, employees }, c.id, c.industry, old.saveId, used)
    const assigned = old.tasks.find(t => t.clientId === c.id && t.department === 'CE' && t.status === 'inProgress')
    fields.primaryOwnerId = assigned?.assignedEmployeeIds[0] ?? fields.primaryOwnerId
    return { ...c, ...fields, backupOwnerId: c.backupOwnerId ?? fields.backupOwnerId,
      primaryOwnerId: c.primaryOwnerId === undefined ? fields.primaryOwnerId : c.primaryOwnerId }
  })
  const result = { ...old, employees, clients, schemaVersion: 6, candidates: old.candidates.map(person),
    company: { ...old.company, ceoName: old.company.ceoName?.trim() || 'CEO', negativeCashDays: 0,
      everHadArrears: false, hiringFreeze: false, lastSalaryCutDay: null },
    resignedEmployees: (old.resignedEmployees ?? []).map(staff),
    pendingServiceRequests: old.pendingServiceRequests ?? [], recentOfficeActivities: old.recentOfficeActivities ?? [] }
  syncCrisis(result)
  return result
}

function upgradeLegacy(input: object & { schemaVersion: unknown }): unknown {
  if (input.schemaVersion === 5 || input.schemaVersion === 4) return input
  if (input.schemaVersion === 0 && Object.keys(input).length === 4 &&
    'saveId' in input && 'revision' in input && 'gameVersion' in input)
    return { ...createInitialState(1), ...input, schemaVersion: 6 }
  if (input.schemaVersion === 0 && 'office' in input) return { ...createInitialState(1), ...input }
  if (input.schemaVersion === 3) return upgradeV3(input)
  if (input.schemaVersion !== 1 && input.schemaVersion !== 2) throw new Error('Unsupported save schema')
  // 舊版擴建將座位編到第 16 號，搬移座位時保留設備格位與原交易鍵。
  const old = input as unknown as GameState
  const expanded = old.office.expanded
  const hq = old.office.floors[0]
  const upstairs = hq.seatIds.slice(floors[1].cap)
  const office = { ...old.office, unlockedFloors: expanded ? [1, 2] : [1], decor: old.office.decor ?? [],
    headcountCap: floors[expanded ? 2 : 1].cap,
    floors: expanded ? [{ ...hq, seatIds: hq.seatIds.slice(0, floors[1].cap) },
      { id: 2, status: 'active', seatIds: upstairs, slotIds: [], departments: [...hq.departments] }]
      : [hq] }
  return upgradeV3({ annualBonusPolicy: 'market', lastBonusPolicy: null, ...input, office,
    progression: { ...old.progression, level: 1 },
    employees: old.employees.map(e => {
      const original = employees.find(x => x.id === e.id && x.department === e.department)
      const defaults = original ? { specialty: original.specialty, specialtyProficiency: original.specialtyProficiency }
        : training(migrateAttributes(e.attributes), e.department)
      return Object.assign({ rank: 'assistant', experience: e.exp, isDepartmentHead: false },
        input.schemaVersion === 1 ? defaults : {}, e,
        { floorId: expanded && upstairs.includes(e.seatId) ? 2 : e.floorId })
    }),
    candidates: input.schemaVersion === 2 ? old.candidates : old.candidates.map(c => ({ ...training(migrateAttributes(c.attributes)), ...c })),
    clients: input.schemaVersion === 2 ? old.clients : old.clients.map(c => Object.assign({ taskForce: [], renewalStrategy: null, riNegotiation: null }, c)),
  })
}

export function migrateAttributes(a: Record<string, unknown>): Candidate['attributes'] {
  if ('sales' in a) return a as Candidate['attributes']
  const read = (key: string) => typeof a[key] === 'number' && Number.isFinite(a[key]) ? a[key] : 50
  const score = (n: number) => clamp(Math.round(n), 1, 100)
  return {
    sales: score(0.65 * read('BD') + 0.35 * read('REL')),
    expertise: score(0.60 * read('INS') + 0.40 * read('ANA')),
    globalMarket: score(0.55 * read('NEG') + 0.25 * read('INS') + 0.20 * read('REL')),
    claims: score(0.45 * read('INS') + 0.35 * read('ANA') + 0.20 * read('NEG')),
    loyalty: score(0.55 * read('TEAM') + 0.45 * read('REL')),
    management: score(0.50 * read('OPS') + 0.35 * read('LEAD') + 0.15 * read('TEAM')),
  }
}
