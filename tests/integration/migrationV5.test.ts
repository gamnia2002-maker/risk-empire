import { expect, test } from 'vitest'
import { simulationSession } from '../../src/engine/simulation'
import { attendanceDefaults } from '../../src/engine/employees/attendance'
import { migrate } from '../../src/persistence/migrations'
import { validateSave } from '../../src/persistence/validation'

function legacy(schemaVersion: number) {
  const run = simulationSession(71)
  for (let day = 0; day < 30; day++) {
    run.tick()
    while (run.state.events.pending.length) {
      const id = run.state.events.pending[0]!.eventInstanceId
      run.send({ type: 'resolveEvent', commandId: id, eventInstanceId: id, optionId: 'B' })
    }
  }
  const { recentOfficeActivities, pendingServiceRequests, resignedEmployees, ...state } = run.state
  const clients = state.clients.map(({ id, industry, size, trust, activePolicyIds, status, taskForce, renewalStrategy, riNegotiation }) =>
    ({ id, name: id, industry, size, trust, activePolicyIds, status, taskForce, renewalStrategy, riNegotiation }))
  const employees = state.employees.map(e => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in attendanceDefaults))))
  return { ...state, clients, employees, schemaVersion, gameVersion: '1.0.0', saveId: 'office', revision: 5 }
}

test.each([0,1,2,3,4])('v%i preserves history and migrates exactly once', version => {
  const old = legacy(version)
  const save = validateSave(old)
  expect(save.schemaVersion).toBe(5)
  expect(save.ledger.length).toBeGreaterThan(0)
  for (const key of ['rngState','ledger','receivables','events','policies','tasks'] as const)
    expect(save[key]).toEqual(old[key])
  save.employees.forEach((e,i) => expect(e).toMatchObject({ ...old.employees[i], ...attendanceDefaults }))
  save.clients.forEach((c,i) => {
    const { name, ...fields } = old.clients[i]!
    expect(c).toMatchObject(fields)
    expect(c.name).not.toBe(name)
    expect(c.name).toBe(c.companyNameZh)
  })
  expect(save.recentOfficeActivities).toEqual([])
  expect(save.pendingServiceRequests).toEqual([])
  expect(migrate(save)).toEqual(save)
  expect(migrate(old)).toEqual(save)
})

test('v5 rejects corrupt assignments, pressure, names and references', () => {
  const s = validateSave(legacy(4))
  for (const patch of [{ delegationPressure: 101 }, { employmentStatus: 'resigned' }, { attendanceStatus: 'sick_leave' }])
    expect(() => validateSave({ ...s, employees: [{ ...s.employees[0], ...patch }, ...s.employees.slice(1)] })).toThrow()
  for (const patch of [{ name: 'wrong' }, { primaryOwnerId: 'missing' }, { monthlyDelegationTrustPenalty: 11 }])
    expect(() => validateSave({ ...s, clients: [{ ...s.clients[0], ...patch }, ...s.clients.slice(1)] })).toThrow()
})
